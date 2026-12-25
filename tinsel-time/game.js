// Tinsel Time's TV page. rules.js decides, packs.js holds the questions, link.js finds the phones. Everything a phone sends is
// matched against a fixed pattern in heard(); a phone can press buttons, and choose its own name and ornament, nothing more.
import { Quiz, deal, SPOTS } from './rules.js';
import { PACKS } from './packs.js';
const $ = i => document.getElementById(i), LINK_V = 1, KEEP_MS = 5 * 60000, TIMES = [20, 30, 45], ABC = ['A', 'B', 'C'];
const store = (k, v) => { try { return v === undefined ? localStorage.getItem('tt-' + k) : localStorage.setItem('tt-' + k, v); } catch { return null; } };
const esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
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
const seats = new Map(), phones = new Map(); let mode = 'lobby', paused = false, quiz = null, host = null, count = 0, couch = -9; // couch: the last question answered with the remote, keys or a tap here
let team = store('team') !== '0', secs = TIMES.includes(+store('secs')) ? +store('secs') : 30, cursor = 0;
const here = () => [...seats.values()].filter(s => s.on), couchIn = () => !!quiz && quiz.at - couch < 2;
const everyone = () => [...seats.values()].map(s => ({ id: s.id, look: s.look, name: s.name, on: s.on })).concat(couchIn() || quiz?.score.has('couch') ? [{ id: 'couch', look: -1, name: 'Couch', on: couchIn() }] : []);
const canAnswer = () => [...here().map(s => s.id), ...(couchIn() ? ['couch'] : [])];
function sit(n, id, look, name) {
  let s = seats.get(id); const old = s && s.on && s.n;
  if (!s) {
    for (const [k, o] of seats) if (!o.on && (Date.now() - o.left > KEEP_MS || seats.size >= 12)) seats.delete(k);
    if (seats.size >= 12) return; count++; s = { id, look: 0, name: '' }; seats.set(id, s); s.look = -1;
  }
  if (old && old !== n) { phones.delete(old); host && host.drop(old); }
  s.n = n; s.on = true; phones.set(n, id);
  if (s.look < 0) s.look = free(look, s) ? look : ttLooks.findIndex((_, i) => free(i, s));
  if (!s.name) s.name = clean(name) || 'Player ' + count; else if (clean(name)) s.name = clean(name);
  chime([76, 83]); draw();
}
const free = (i, me) => i >= 0 && i < ttLooks.length && ![...seats.values()].some(s => s !== me && s.look === i);

// ---------- menus: the same rows on the TV and on every phone ----------
const MENUS = {
  lobby: () => [['Play', '', start], [team ? 'Teamwork' : 'Rivals', hhModes.of(team ? 'team' : 'rivals').line, () => { team = !team; store('team', team ? 1 : 0); }], [`${secs} seconds`, 'to answer', () => { secs = TIMES[(TIMES.indexOf(secs) + 1) % TIMES.length]; store('secs', secs); }], [sound ? 'Sound on' : 'Sound off', '', () => { sound = !sound; store('sound', sound ? 1 : 0); chime([76]); }]],
  end: () => [['Play again', '', start], ['Back', 'to the join screen', lobby]],
  pause: () => [['Keep going', '', () => { paused = false; }], ['Stop', 'this game', lobby]],
};
const menuNow = () => paused ? 'pause' : mode === 'play' ? null : mode, rows = () => { const m = menuNow(); return m ? MENUS[m]() : null; };
function choose(i) { const r = rows(); if (!r || !r[i]) return; const was = menuNow(); r[i][2](); if (menuNow() !== was) cursor = 0; draw(); }
function start() { const d = deal(PACKS[0].list, (() => { try { const s = JSON.parse(store('seen')); return Array.isArray(s) ? s : []; } catch { return []; } })()); store('seen', JSON.stringify(d.seen)); couch = here().length ? -9 : 0; quiz = new Quiz({ questions: d.picked, team, secs, who: canAnswer }); mode = 'play'; paused = false; cursor = 0; phase = 'ask'; pick = 0; $('hung').textContent = ''; chime([72, 76, 79]); }
function lobby() { mode = 'lobby'; paused = false; quiz = null; cursor = 0; $('hung').textContent = ''; for (const [k, s] of seats) if (!s.on) seats.delete(k); }

// ---------- playing ----------
let phase = '', pick = 0;
function answer(id, i) { if (mode !== 'play' || paused || !quiz.answer(id, i)) return; bell(84, 0, 0.07, 0.5); draw(); }
function next() { if (mode === 'play' && !paused && quiz.phase === 'show' && quiz.left < 7.5) { quiz.next(); changed(); } }
function changed() {
  phase = quiz.phase; pick = 0;
  if (phase === 'show') { chime(quiz.got.length ? [79, 84, 88] : [72, 71]); for (const [n, id] of phones) if (quiz.answers.has(id)) send(n, quiz.got.includes(id) ? 'H right' : 'H wrong'); }
  if (phase === 'end') { mode = 'end'; cursor = 0; if (!team || quiz.full) jingle(); else chime([72, 76, 79, 84]); }
  draw();
}
let was = performance.now(), second = -1;
function step(dt) { if (mode !== 'play' || paused) return; quiz.step(dt); if (quiz.phase !== phase) changed(); const s = Math.ceil(quiz.left); if (s !== second) { second = s; $('clock').textContent = s; } }
setInterval(() => { const now = performance.now(), dt = Math.min(1, (now - was) / 1000); was = now; if (!flags.has('still')) step(dt); }, 100);

// ---------- the picture ----------
// where ornaments hang, in hundredths of the tree, filled in this mixed order so it never looks lopsided
const SPOT = [[50, 30], [33, 62], [67, 60], [42, 45], [60, 74], [22, 74], [57, 43], [78, 74], [47, 17], [50, 59], [40, 75], [35, 34], [64, 32], [28, 50], [72, 47], [49, 82], [31, 80], [69, 81], [15, 81], [85, 80]];
const put = (el, html) => { if (el.shown !== html) { el.shown = html; el.innerHTML = html; } }, who = (l, f) => l.map(f).join('');
function draw() {
  tellSoon(); const p = everyone(), m = menuNow(), up = mode === 'lobby' && menuNow() === 'lobby';
  $('lobby').hidden = mode !== 'lobby'; $('play').hidden = mode !== 'play'; $('end').hidden = mode !== 'end'; $('pause').hidden = !paused;
  for (const k of ['lobby', 'end', 'pause']) if (k === m) put($(k + 'Menu'), rows().map(([t, s], i) => `<button data-m="${i}" class="${i ? '' : 'go '}${i === cursor ? 'on' : ''}">${esc(t)}${s ? `<small>${esc(s)}</small>` : ''}</button>`).join(''));
  document.body.classList.toggle('full', mode === 'lobby' || (!!quiz && (team ? quiz.full : mode === 'end'))); // (the join screen shows the tree at its best)
  if (up) { put($('lobbyWho'), who(p.filter(s => s.on), s => `<div>${ttBall(s.look)}<span>${esc(s.name)}</span></div>`)); $('joinSay').textContent = navigator.onLine === false ? 'Phones need the internet to join' : 'Scan with your phone to play'; }
  if (!quiz) return;
  const spots = team ? quiz.hung : p.filter(s => quiz.score.has(s.id)).map(s => s.id), H = $('hung'); // Rivals: one ornament for each player with a point
  for (let i = H.children.length; i < Math.min(spots.length, SPOTS); i++) { const s = p.find(x => x.id === spots[i]); H.insertAdjacentHTML('beforeend', ttBall(s ? s.look : -1)); const b = H.lastElementChild, [x, y] = SPOT[i]; b.style.left = x + '%'; b.style.top = y + '%'; b.classList.add('new'); setTimeout(() => b.classList.remove('new'), 60 + 160 * (i % 4)); }
  if (mode === 'play') {
    const q = quiz.q, show = quiz.phase === 'show'; $('play').classList.toggle('show', show); $('num').textContent = `Question ${quiz.at + 1} of ${quiz.list.length}`; $('q').textContent = q.q; $('clock').hidden = show; $('clock').textContent = Math.ceil(quiz.left);
    put($('answers'), q.a.map((a, i) => `<button class="ans a${i}${show && i === q.right ? ' yes' : ''}${!show && couchIn() && !quiz.answers.has('couch') && i === pick ? ' cur' : ''}" data-a="${i}"><b>${ABC[i]}</b>${esc(a)}${show && i === q.right ? '<em>✓</em>' : ''}</button>`).join(''));
    $('more').textContent = show ? q.more : '';
    put($('playWho'), who(p.filter(s => s.on), s => { const got = quiz.got.includes(s.id), in_ = quiz.answers.has(s.id); return `<div class="${show ? got ? '' : 'off' : in_ ? '' : 'off'}">${ttBall(s.look)}${show ? got ? '✓' : '&nbsp;' : in_ ? 'In' : '…'}</div>`; }));
  }
  if (mode === 'end') {
    const n = quiz.hung.length; $('endTitle').textContent = team ? quiz.full ? 'The tree is full!' : `${n} ornaments up!` : 'Nice playing!';
    $('endSay').textContent = team ? `${quiz.right} right answers, all together.${quiz.full ? '' : ` ${SPOTS} light the star.`}` : 'Most right answers wins.';
    put($('endWho'), team ? who(p.filter(s => quiz.score.has(s.id)), s => `<div>${ttBall(s.look)}<span>${esc(s.name)}</span></div>`) : who(quiz.places(p.map(s => s.id)), r => { const s = p.find(x => x.id === r.id); return `<div><b>${r.place === 1 && r.n ? 'Win' : r.place}</b>${ttBall(s.look)}<span>${esc(s.name)}</span><em>✓${r.n}</em></div>`; }));
  }
}

// ---------- the remote, keys and touch ----------
const KEY = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 };
function key(k) {
  wake(); if (menuNow()) { if (KEY[k]) { cursor = (cursor + KEY[k] + rows().length) % rows().length; draw(); } else if (k === 'Enter') choose(cursor); return; }
  if (quiz.phase === 'show') { if (k === 'Enter') next(); return; }
  if (quiz.answers.has('couch')) return; const fresh = !couchIn(); couch = quiz.at; if (!fresh && KEY[k]) pick = (pick + KEY[k] + 3) % 3; else if (!fresh && k === 'Enter') return answer('couch', pick); draw(); // the first press only lights an answer up
}
window.ttBack = () => { if (mode === 'play') { paused = !paused; cursor = 0; draw(); return true; } if (mode === 'end') { lobby(); draw(); return true; } return false; };
window.onRemoteKey = (player, k, down) => { if (down) key(k); };
addEventListener('keydown', e => { if (e.repeat) return; if (KEY[e.key] || e.key === 'Enter') { e.preventDefault(); key(e.key); } else if (/^[abc]$/i.test(e.key) && mode === 'play' && !paused) { couch = quiz.at; answer('couch', 'abc'.indexOf(e.key.toLowerCase())); } else if (e.key === 'Escape' || e.key === 'Backspace') ttBack(); });
document.addEventListener('click', e => { wake(); const m = e.target.closest('[data-m]'), a = e.target.closest('[data-a]'); if (m) choose(+m.dataset.m); else if (a && quiz && quiz.phase === 'ask') { couch = quiz.at; answer('couch', +a.dataset.a); } else if (mode === 'play' && !paused) next(); });
let lock = null; const awake = () => { if (navigator.wakeLock && !lock && !document.hidden) navigator.wakeLock.request('screen').then(l => { lock = l; l.onrelease = () => { lock = null; }; }).catch(() => {}); }; addEventListener('pointerdown', awake); addEventListener('keydown', awake); document.addEventListener('visibilitychange', awake); awake(); wake();

// ---------- the phones ----------
const send = (n, t) => host && host.send(n, t);
function stateFor(n) {
  const s = seats.get(phones.get(n)); if (!s) return { v: LINK_V, mode: 'full' };
  const o = { v: LINK_V, mode: paused ? 'pause' : mode, me: { look: s.look, name: s.name } }, r = rows(); if (r) o.menu = r.map(([label, note]) => ({ label, note }));
  if (mode === 'lobby') o.free = ttLooks.map((_, i) => free(i, s) ? 1 : 0);
  if (mode === 'play') { const q = quiz.q, show = quiz.phase === 'show'; Object.assign(o, { num: quiz.at + 1, of: quiz.list.length, q: q.q, a: q.a, mine: quiz.answers.has(s.id) ? quiz.answers.get(s.id) : -1 }); if (show) { o.right = q.right; o.more = q.more; } }
  if (mode === 'end') o.say = team ? $('endTitle').textContent : `You got ${quiz.score.get(s.id) || 0} right`;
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
    if ((m = /^A ([012])$/.exec(t))) return answer(s.id, +m[1]);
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
if (flags.has('still')) window.ttDebug = { step, link, seats, get quiz() { return quiz; }, get mode() { return mode; }, get paused() { return paused; }, set hook(f) { host = { send: f, drop() {} }; }, stateFor };
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
