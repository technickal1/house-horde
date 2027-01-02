// Tinsel Time's TV page. rules.js decides, packs.js holds the questions, link.js finds the phones. Everything a phone sends is
// matched against a fixed pattern in heard(); a phone can press buttons, and choose its own name and ornament, nothing more. pics.js holds the faces
// a phone sends for Nice List.
import { Quiz, Votes, deal, dealDuel, shuffle, SPOTS } from './rules.js';
import { PACKS, LIKELY } from './packs.js';
import { Faces, MOST } from './pics.js';
const $ = i => document.getElementById(i), LINK_V = 3, KEEP_MS = 5 * 60000, TIMES = [20, 30, 45], ABC = ['A', 'B', 'C'];
const store = (k, v) => { try { return v === undefined ? localStorage.getItem('tt-' + k) : localStorage.setItem('tt-' + k, v); } catch { return null; } };
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
// what can be played: questions for everybody, the superfan against the family, and votes on faces
const GAMES = [{ id: 'trivia', name: 'Christmas Trivia', note: 'tap to change' }, { id: 'fan', name: 'Twenty One Pilots', note: 'tap to change' }, { id: 'lore', name: 'Pilots Lore', note: 'tap to change' }, { id: 'nice', name: 'Nice List', note: 'tap to change' }];
const flags = new Set(location.hash.slice(1).split(','));
const clean = s => s.replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 10).trim();

// ---------- sound: soft bells. 'playback' because a Chromecast drops sound without it; it comes a little late, so nothing is timed by it ----------
let audio = null, sound = store('sound') !== '0';
function wake() { try { audio ||= new AudioContext({ latencyHint: 'playback' }); if (audio.state === 'suspended') audio.resume().catch(() => {}); } catch { /* no sound here */ } }
function bell(note, at = 0, loud = 0.16, long = 1.1) {
  if (!sound || !audio || audio.state !== 'running') return; const t = audio.currentTime + 0.02 + at, f = 440 * 2 ** ((note - 69) / 12);
  for (const [k, v] of [[1, 1], [2.76, 0.28], [5.4, 0.1]]) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(loud * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + long / Math.sqrt(k)); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + long); }
}
const chime = notes => notes.forEach((n, i) => bell(n, i * 0.13));
// the chorus of Jingle Bells (1857, nobody's property), for a full tree: [note, beats]
const jingle = () => { let t = 0.5; for (const [n, b] of [[76, 1], [76, 1], [76, 2], [76, 1], [76, 1], [76, 2], [76, 1], [79, 1], [72, 1.5], [74, 0.5], [76, 4]]) { bell(n, t, 0.14, 1.4); bell(n - 12, t, 0.05, 1.4); t += b * 0.27; } };

// ---------- who is here ----------
// a seat belongs to a phone's own id, so a phone that drops out and comes back finds its name, ornament and points
const seats = new Map(), phones = new Map(); let mode = 'lobby', paused = false, quiz = null, host = null, count = 0; // (the TV's own players are in couches, below)
let team = store('team') !== '0', secs = TIMES.includes(+store('secs')) ? +store('secs') : 30, cursor = 0, game = Math.max(0, GAMES.findIndex(g => g.id === store('game'))), votes = 8, fan = '', faces = [];
const pics = Faces(clean, () => { rehang(); draw(); }), kind = () => GAMES[game].id, band = () => kind() === 'fan' || kind() === 'lore', nice = () => quiz instanceof Votes, duel = () => !!quiz && !!quiz.fan;
const here = () => [...seats.values()].filter(s => s.on), // the couch: the keyboard or a tap here, and each remote as a player of its own. at: the last question it took part in; pick: the answer lit up for it
  couches = new Map(), sits = c => !!quiz && quiz.at - c.at < 2, couch = (id, name) => { let c = couches.get(id); if (!c) couches.set(id, c = { id, name, at: -9, pick: 0 }); return c; }, sitting = () => [...couches.values()].filter(sits);
const everyone = () => [...seats.values()].map(s => ({ id: s.id, look: s.look, name: s.name, on: s.on })).concat([...couches.values()].filter(c => sits(c) || quiz?.score?.has(c.id)).map(c => ({ id: c.id, look: -1, name: c.name, on: sits(c) })));
const canAnswer = () => [...here().map(s => s.id), ...sitting().map(c => c.id)];
/** Marks an answer that somebody on the couch has lit up: a ring, and whose it is when there are more than one. */
const lit = i => { const l = quiz.phase === 'ask' ? sitting().filter(c => c.pick === i && !quiz.answers.has(c.id)) : []; return { on: l.length > 0, tag: l.length && sitting().length > 1 ? `<u>${l.map(c => esc(c.name)).join(', ')}</u>` : '' }; };
function sit(n, id, look, name) {
  let s = seats.get(id); const old = s && s.on && s.n;
  if (!s) {
    for (const [k, o] of seats) if (!o.on && (Date.now() - o.left > KEEP_MS || seats.size >= 12)) seats.delete(k);
    if (seats.size >= 12) return; count++; s = { id, look: 0, name: '' }; seats.set(id, s); s.look = -1; pics.only([...seats.keys()]);
  }
  if (old && old !== n) { phones.delete(old); host && host.drop(old); }
  s.n = n; s.on = true; phones.set(n, id);
  if (s.look < 0) s.look = free(look, s) ? look : ttLooks.findIndex((_, i) => free(i, s));
  if (!s.name) s.name = clean(name) || 'Player ' + count; else if (clean(name)) s.name = clean(name);
  chime([76, 83]); draw();
}
/** Everybody who can be voted for: the players, then people somebody added on a phone. A player with the same name as a saved face is that face. */
const people = () => { const p = here().map(s => ({ id: s.id, name: s.name, look: s.look })), names = p.map(s => s.name.toLowerCase()); return [...p, ...pics.all().filter(f => !names.includes(f.name.toLowerCase())).map(f => ({ id: '', name: f.name, look: -2 }))].slice(0, MOST); };
/** A player's face is the one added on that phone, or else a saved one with the same name; it sits in the player's ornament. */
const faceOf = p => p.id && pics.mine(p.id) || pics.of(p.name);
const badge = p => { const u = faceOf(p); return p.look > -2 ? ttBall(p.look, u) : u ? `<i class="face"><img src="${u}" alt="" draggable="false"></i>` : `<i class="face none"><b>${esc([...p.name][0] || '')}</b></i>`; };
const superfan = () => { const p = here(); return p.find(s => s.id === fan) || p[0]; };
const free = (i, me) => i >= 0 && i < ttLooks.length && ![...seats.values()].some(s => s !== me && s.look === i);

// ---------- menus: the same rows on the TV and on every phone ----------
const MENUS = {
  lobby: () => [['Play', '', start], [GAMES[game].name, GAMES[game].note, () => { game = (game + 1) % GAMES.length; store('game', GAMES[game].id); }], { trivia: () => [team ? 'Teamwork' : 'Rivals', hhModes.of(team ? 'team' : 'rivals').line, () => { team = !team; store('team', team ? 1 : 0); }],
    [kind() === 'lore' ? 'lore' : 'fan']: () => here().length > 1 ? [superfan().name, 'is the superfan', () => { const p = here(); fan = p[(p.indexOf(superfan()) + 1) % p.length].id; }] : ['Superfan', 'needs two phones', () => {}], nice: () => people().length > 1 ? [`${votes} votes`, `on ${people().length} people`, () => { votes = { 5: 8, 8: 12, 12: 5 }[votes]; }] : ['Add faces', 'on a phone first', () => {}] }[kind()](), [`${secs} seconds`, 'to answer', () => { secs = TIMES[(TIMES.indexOf(secs) + 1) % TIMES.length]; store('secs', secs); }]],
  end: () => [['Play again', '', start], ['Back', 'to the join screen', lobby]],
  pause: () => [['Keep going', '', () => { paused = false; }], ['Stop', 'this game', lobby], [sound ? 'Sound on' : 'Sound off', '', () => { sound = !sound; store('sound', sound ? 1 : 0); chime([76]); }]],
};
const menuNow = () => paused ? 'pause' : mode === 'play' ? null : mode, rows = () => { const m = menuNow(); return m ? MENUS[m]() : null; };
function choose(i) { const r = rows(); if (!r || !r[i]) return; const was = menuNow(); r[i][2](); if (menuNow() !== was) cursor = 0; draw(); }
const seenOf = k => { try { const s = JSON.parse(store(k)); return Array.isArray(s) ? s : []; } catch { return []; } };
function start() {
  const k = kind(); for (const c of couches.values()) { c.at = !here().length && c === last ? 0 : -9; c.pick = 0; }
  if (k === 'nice') {
    if (people().length < 2) return; faces = people(); const old = seenOf('voted'), fresh = shuffle(LIKELY.filter(l => !old.includes(l[1]))), list = [...fresh, ...shuffle(LIKELY.filter(l => old.includes(l[1])))].slice(0, votes);
    store('voted', JSON.stringify([...(fresh.length < votes ? [] : old), ...list.map(l => l[1])])); quiz = new Votes({ list, faces, secs, who: canAnswer });
  } else {
    // (Pilots Lore is the story's questions out of the same pack, so a question seen in one game isn't new in the other)
    const two = band() && here().length > 1, pack = PACKS[band() ? 1 : 0], list = k === 'lore' ? pack.list.filter(q => q.lore) : pack.list, seen = 'seen' + (band() ? '-fan' : ''), old = seenOf(seen), d = (two ? dealDuel : deal)(list, old), used = d.picked.map(q => q.q); store(seen, JSON.stringify([...old.filter(q => !used.includes(q) && pack.list.some(x => x.q === q)), ...used]));
    quiz = new Quiz({ questions: d.picked, team: band() || team, secs, who: canAnswer, fan: two ? superfan().id : '' });
  }
  mode = 'play'; paused = false; cursor = 0; phase = 'ask'; $('hung').textContent = ''; chime([72, 76, 79]);
}
function lobby() { mode = 'lobby'; paused = false; quiz = null; cursor = 0; $('hung').textContent = ''; for (const [k, s] of seats) if (!s.on) seats.delete(k); }

// ---------- playing ----------
let phase = '';
function answer(id, i) { if (mode !== 'play' || paused || !quiz.answer(id, i)) return; bell(84, 0, 0.07, 0.5); draw(); }
function next() { if (mode === 'play' && !paused && quiz.phase === 'show' && quiz.left < 7.5) { quiz.next(); changed(); } }
/** People who came in during a vote can be voted for from the next question on. */
function joinIn() { if (nice()) for (const p of people()) if (faces.length < MOST && !faces.some(f => p.id ? f.id === p.id : f.name.toLowerCase() === p.name.toLowerCase())) faces.push(p); }
function changed() {
  phase = quiz.phase; for (const c of couches.values()) c.pick = 0; if (phase === 'ask') joinIn();
  if (phase === 'show') { chime(nice() || quiz.got.length ? [79, 84, 88] : [72, 71]); for (const [n, id] of phones) if (nice() ? false : quiz.answers.has(id)) send(n, quiz.got.includes(id) ? 'H right' : 'H wrong'); }
  if (phase === 'end') { mode = 'end'; cursor = 0; if (nice() || !quiz.team || quiz.full) jingle(); else chime([72, 76, 79, 84]); }
  draw();
}
let was = performance.now(), second = -1;
function step(dt) { if (mode !== 'play' || paused) return; quiz.step(dt); if (quiz.phase !== phase) changed(); const s = Math.ceil(quiz.left); if (s !== second) { second = s; $('clock').textContent = s; } }
setInterval(() => { const now = performance.now(), dt = Math.min(1, (now - was) / 1000); was = now; if (!flags.has('still')) step(dt); }, 100);

// ---------- the picture ----------
// where ornaments hang, in hundredths of the tree, filled in this mixed order so it never looks lopsided
const SPOT = [[50, 30], [33, 62], [67, 60], [42, 45], [60, 74], [22, 74], [57, 43], [78, 74], [47, 17], [50, 59], [40, 75], [35, 34], [64, 32], [28, 50], [72, 47], [49, 82], [31, 80], [69, 81], [15, 81], [85, 80]];
/** A face that comes, changes or goes after its ornaments were hung. */
function rehang() { for (const b of $('hung').children) { const s = seats.get(b.dataset.id), d = document.createElement('div'); if (!s) continue; d.innerHTML = ttBall(s.look, faceOf(s)); b.replaceChildren(...d.firstChild.childNodes); } }
const put = (el, html) => { if (el.shown !== html) { el.shown = html; el.innerHTML = html; } }, who = (l, f) => l.map((x, i) => f(x, i)).join('');
/** With few enough people their faces are drawn bigger. */
const crowd = (id, l, most) => { $(id).classList.toggle('few', l.length <= most); return l; };
function draw() {
  tellSoon(); const p = everyone(), m = menuNow(), up = mode === 'lobby' && menuNow() === 'lobby';
  $('lobby').hidden = mode !== 'lobby'; $('play').hidden = mode !== 'play'; $('end').hidden = mode !== 'end'; $('pause').hidden = !paused;
  for (const k of ['lobby', 'end', 'pause']) if (k === m) put($(k + 'Menu'), rows().map(([t, s], i) => `<button data-m="${i}" class="${i ? '' : 'go '}${i === cursor ? 'on' : ''}">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</button>`).join(''));
  document.body.classList.toggle('wide', nice() && mode !== 'lobby'); document.body.classList.toggle('full', mode === 'lobby' || (!!quiz && (mode === 'end' && !quiz.team || quiz.full))); // (the join screen shows the tree at its best)
  if (up) { put($('lobbyWho'), who(crowd('lobbyWho', kind() === 'nice' ? people() : here(), 8), s => `<div>${badge(s)}<span>${esc(s.name)}</span></div>`)); $('joinSay').textContent = navigator.onLine === false ? 'Phones need the internet to join' : 'Scan to play, then add your face'; }
  if (!quiz) return; if (nice()) return drawVotes(p);
  const spots = quiz.team || duel() ? quiz.hung : p.filter(s => quiz.score.has(s.id)).map(s => s.id), H = $('hung'); // Rivals: one ornament for each player with a point
  for (let i = H.children.length; i < Math.min(spots.length, SPOTS); i++) { const s = p.find(x => x.id === spots[i]); H.insertAdjacentHTML('beforeend', ttBall(s ? s.look : -1, s ? faceOf(s) : '')); const b = H.lastElementChild, [x, y] = SPOT[i]; b.dataset.id = spots[i]; b.style.left = x + '%'; b.style.top = y + '%'; b.classList.add('new'); setTimeout(() => b.classList.remove('new'), 60 + 160 * (i % 4)); }
  if (mode === 'play') {
    const q = quiz.q, show = quiz.phase === 'show'; $('play').classList.toggle('show', show); $('num').textContent = duel() && show ? pointSay() : duel() ? `${quiz.at + 1} of ${quiz.list.length}, for ${quiz.q.side === 'fan' ? fanName() : 'the family'}` : `Question ${quiz.at + 1} of ${quiz.list.length}`; $('score').textContent = duel() ? `Family ${quiz.sides.fam}, ${fanName()} ${quiz.sides.fan}` : ''; $('q').textContent = q.q; $('clock').hidden = show; $('clock').textContent = Math.ceil(quiz.left);
    put($('answers'), q.a.map((a, i) => `<button class="ans a${i}${show && i === q.right ? ' yes' : ''}${lit(i).on ? ' cur' : ''}" data-a="${i}"><b>${ABC[i]}</b>${esc(a)}${lit(i).tag}${show && i === q.right ? '<em>✓</em>' : ''}</button>`).join(''));
    $('more').textContent = show ? q.more : '';
    put($('playWho'), who(crowd('playWho', p.filter(s => s.on), 9), s => { const got = quiz.got.includes(s.id), in_ = quiz.answers.has(s.id); return `<div class="${show ? got ? '' : 'off' : in_ ? '' : 'off'}">${badge(s)}${show ? got ? '✓' : '&nbsp;' : in_ ? 'In' : '…'}</div>`; }));
  }
  if (mode === 'end') {
    const n = quiz.hung.length, { fan: f, fam } = quiz.sides; $('endTitle').textContent = duel() ? f === fam ? 'It’s a draw!' : f > fam ? `${fanName()} wins!` : 'The family wins!' : quiz.team ? quiz.full ? 'The tree is full!' : `${n} ornaments up!` : 'Nice playing!';
    $('endSay').textContent = duel() ? `Family ${fam}, ${fanName()} ${f}` : quiz.team ? `${quiz.right} right answers, all together.${quiz.full ? '' : ` ${SPOTS} light the star.`}` : 'Most right answers wins.';
    put($('endWho'), quiz.team ? who(crowd('endWho', p.filter(s => quiz.score.has(s.id)), 8), s => `<div>${badge(s)}<span>${esc(s.name)}</span></div>`) : who(crowd('endWho', quiz.places(p.map(s => s.id)), 8), r => { const s = p.find(x => x.id === r.id); return `<div>${duel() ? '' : `<b>${r.place === 1 && r.n ? 'Win' : r.place}</b>`}${badge(s)}<span>${esc(s.name)}</span><em>✓${r.n}</em></div>`; }));
  }
}
const fanName = () => seats.get(quiz.fan)?.name || 'Superfan', pointSay = () => { const w = quiz.point, n = w === 'fan' ? fanName() : 'The family'; return !w ? 'Nobody got it' : w === quiz.q.side ? `${n} got it!` : `${n} stole it!`; };
const across = () => { const n = faces.length; return n <= 6 ? n : Math.min(8, Math.ceil(n / 2)); };
function drawVotes(p) {
  if (mode === 'play') {
    const show = quiz.phase === 'show', in_ = quiz.answers.size, all = canAnswer().length; $('play').classList.toggle('show', show); $('score').textContent = ''; $('num').textContent = `Vote ${quiz.at + 1} of ${quiz.list.length}`; $('clock').hidden = show; $('clock').textContent = Math.ceil(quiz.left);
    $('q').textContent = `Who is most likely to ${quiz.q[0]}?`; $('more').textContent = show ? !quiz.most ? 'Nobody voted, so the TV picked!' : quiz.won.length > 1 ? `A tie, with ${quiz.most} ${quiz.most > 1 ? 'votes' : 'vote'} each!` : `${quiz.most} of ${in_} ${in_ > 1 ? 'votes' : 'vote'}` : `${in_} of ${all} votes in`;
    put($('answers'), show ? `<div class="won">${who(quiz.won, i => `<div><i class="wreath">${badge(faces[i])}<img src="art/wreath.webp" alt=""></i><span>${esc(faces[i].name)}</span></div>`)}</div>` : `<div class="vote" style="--n:${across()}">${who(faces, (f, i) => `<button data-a="${i}" class="${lit(i).on ? 'cur' : ''}">${badge(f)}<span>${esc(f.name)}</span>${lit(i).tag}</button>`)}</div>`); put($('playWho'), '');
  }
  if (mode === 'end') { $('endTitle').textContent = 'The Nice List'; $('endSay').textContent = 'Santa checked it twice. Everybody here is on it!'; put($('endWho'), who(quiz.prizes, z => `<div>${badge(faces[z.won[0]])}<span>${z.won.map(i => esc(faces[i].name)).join(', ')}<small>${esc(z.prize)}</small></span></div>`)); }
}

// ---------- the remote, keys and touch ----------
const KEY = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
let last = null; // who pressed last on the TV: with no phones, whoever starts a game is playing it
function key(k, id = 'couch', name = 'Couch') {
  const c = last = couch(id, name); wake(); if (menuNow()) { if (KEY[k]) { cursor = (cursor + KEY[k] + rows().length) % rows().length; draw(); } else if (k === 'Enter') choose(cursor); return; }
  if (quiz.phase === 'show') { if (k === 'Enter') next(); return; }
  if (quiz.answers.has(id)) return; const fresh = !sits(c); c.at = quiz.at; if (!fresh && KEY[k]) { const n = quiz.choices, by = nice() && /Up|Down/.test(k) ? KEY[k] * across() : KEY[k]; if (!nice()) c.pick = (c.pick + by + n) % n; else if (c.pick + by >= 0 && c.pick + by < n) c.pick += by; } else if (!fresh && k === 'Enter') return answer(id, c.pick); draw(); // the first press only lights an answer up
}
window.ttBack = () => { if (mode === 'play') { paused = !paused; cursor = 0; draw(); return true; } if (mode === 'end') { lobby(); draw(); return true; } return false; };
window.onRemoteKey = (player, k, down) => { if (down) key(k, 'remote' + player, player > 1 || couches.has('remote2') ? `Remote ${player}` : 'Remote'); if (player > 1 && couches.has('remote1')) couches.get('remote1').name = 'Remote 1'; };
addEventListener('keydown', e => { if (e.repeat) return; if (KEY[e.key] || e.key === 'Enter') { e.preventDefault(); key(e.key); } else if (/^[abc]$/i.test(e.key) && mode === 'play' && !paused && !nice()) { couch('couch', 'Couch').at = quiz.at; answer('couch', 'abc'.indexOf(e.key.toLowerCase())); } else if (e.key === 'Escape' || e.key === 'Backspace') ttBack(); });
document.addEventListener('click', e => { wake(); const m = e.target.closest('[data-m]'), a = e.target.closest('[data-a]'); last = couch('couch', 'Couch'); if (m) choose(+m.dataset.m); else if (a && quiz && quiz.phase === 'ask') { last.at = quiz.at; answer('couch', +a.dataset.a); } else if (mode === 'play' && !paused) next(); });
let lock = null; const awake = () => { if (navigator.wakeLock && !lock && !document.hidden) navigator.wakeLock.request('screen').then(l => { lock = l; l.onrelease = () => { lock = null; }; }).catch(() => {}); }; addEventListener('pointerdown', awake); addEventListener('keydown', awake); document.addEventListener('visibilitychange', awake); awake(); wake();

// ---------- the phones ----------
const send = (n, t) => host && host.send(n, t);
function stateFor(n) {
  const s = seats.get(phones.get(n)); if (!s) return { v: LINK_V, mode: 'full' };
  const o = { v: LINK_V, mode: paused ? 'pause' : mode, me: { look: s.look, name: s.name }, pics: pics.tag(s.id), face: pics.mineTag(s.id) }, r = rows(); if (r) o.menu = r.map(([label, note]) => ({ label, note }));
  if (mode === 'lobby') { o.free = ttLooks.map((_, i) => free(i, s) ? 1 : 0); o.names = people().filter(p => !p.id).map(p => p.name); }
  if (mode === 'play' && nice()) { const show = quiz.phase === 'show'; Object.assign(o, { kind: 'nice', num: quiz.at + 1, of: quiz.list.length, q: `Most likely to ${quiz.q[0]}?`, a: faces.map(f => f.name), looks: faces.map(f => f.look), mine: quiz.answers.has(s.id) ? quiz.answers.get(s.id) : -1 }); if (show) o.won = quiz.won.map(i => faces[i].name).join(', '); }
  else if (mode === 'play') { const q = quiz.q, show = quiz.phase === 'show'; Object.assign(o, { num: quiz.at + 1, of: quiz.list.length, q: q.q, a: q.a, mine: quiz.answers.has(s.id) ? quiz.answers.get(s.id) : -1 }); if (show) { o.right = q.right; o.more = q.more; } if (duel()) o.turn = q.side === 'fan' ? s.id === quiz.fan ? 'Your question!' : `For ${fanName()}. Ready to steal?` : s.id === quiz.fan ? 'For the family. Ready to steal?' : 'For the family!'; }
  if (mode === 'end') o.say = nice() ? quiz.prizes.filter(z => z.won.some(i => faces[i].id === s.id)).map(z => z.prize).slice(0, 3).join(', ') || 'You’re on the Nice List!' : quiz.team || duel() ? $('endTitle').textContent : `You got ${quiz.score.get(s.id) || 0} right`;
  return o;
}
let due = 0; const sent = new Map();
function tellSoon() { due ||= setTimeout(() => { due = 0; for (const n of phones.keys()) { const t = JSON.stringify(stateFor(n)); if (sent.get(n) !== t) { sent.set(n, t); send(n, t); } } }, 50); }
const link = {
  open: () => {}, // nothing until the phone says who it is
  heard: (n, t) => {
    let m; if (typeof t !== 'string') return;
    if ((m = /^J ([a-z0-9]{6,24}) (-1|\d{1,2})(?: (.{0,40}))?$/u.exec(t))) { sent.delete(n); if (!phones.has(n)) phones.set(n, ''); sit(n, m[1], +m[2], m[3] || ''); return tellSoon(); }
    const s = seats.get(phones.get(n)); if (!s) return;
    if ((m = /^A (\d{1,2})$/.exec(t))) return answer(s.id, +m[1]);
    if (pics.heard(s.id, t)) return;
    if ((m = /^L (\d{1,2})$/.exec(t))) { if (mode === 'lobby' && free(+m[1], s)) { s.look = +m[1]; draw(); } return; }
    if ((m = /^N (.{0,40})$/u.exec(t))) { const v = clean(m[1]); if (v) { s.name = v; draw(); } return; }
    if ((m = /^M (lobby|end|pause) (\d)$/.exec(t))) { if (menuNow() === m[1]) choose(+m[2]); return; } // (the name of the menu, so two people pressing at once don't press twice)
    if ((m = /^X (\d{1,2})$/.exec(t))) { if (mode === 'play' && quiz.at + 1 === +m[1]) next(); return; }
    if (t === 'M back' && mode === 'play' && !paused) ttBack();
  },
  gone: n => { const s = seats.get(phones.get(n)); phones.delete(n); sent.delete(n); if (s && s.n === n) { s.on = false; s.left = Date.now(); if (mode === 'lobby') seats.delete(s.id); draw(); } },
};
const rand = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');
let secret = store('secret'); if (!/^[0-9a-f]{40}$/.test(secret || '')) store('secret', secret = rand(20));
const code = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000);
$('joinCode').textContent = code; { const q = hhQr(new URL('controller.html#' + hhTicket, location.href).href), g = $('joinQr'); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); }
if (window.RTCPeerConnection && window.crypto && crypto.subtle && !flags.has('still')) hhHost({ code, secret, name: 'Tinsel Time', address: () => '', ...link }).then(h => { host = h; }).catch(() => {});
/** For the Cast page around this one: how the phone that cast the game finds it, once it is ready. */
window.hhRoom = () => host ? { secret, name: 'Tinsel Time' } : null;
addEventListener('online', draw); addEventListener('offline', draw);
draw(); if (document.fonts) document.fonts.ready.then(draw);
if (flags.has('still')) window.ttDebug = { step, link, seats, get quiz() { return quiz; }, get mode() { return mode; }, get faces() { return faces; }, pics, get paused() { return paused; }, set hook(f) { host = { send: f, drop() {} }; }, stateFor };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
