// Sew Many: the page. rules.js knows the game, audio.js the sounds; this draws the quilt and listens to fingers, keys and
// the TV remote. The canvas is painted only while something moves.
import { Quilt, LEVELS, label } from './rules.js'; import { makeSound } from './audio.js';
const $ = s => document.querySelector(s), flags = location.search + location.hash, TV = /[?&#]tv\b/.test(flags) || window.SM_TV === true, KEY = 'sm-';
document.documentElement.classList.toggle('tv', TV);
const store = { get(k) { try { return JSON.parse(localStorage.getItem(KEY + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch { /* private browsing: plays without saving */ } }, drop(k) { try { localStorage.removeItem(KEY + k); } catch { /* the same */ } } };
const set = { level: 'medium', sound: true, ...store.get('set') }; if (!Object.hasOwn(LEVELS, set.level)) set.level = 'medium';
const sound = makeSound(TV); sound.on = set.sound;
const bestOf = l => { const b = store.get('best-' + l); return { score: +b?.score || 0, top: +b?.top || 0 }; };

let q = null, mode = 'title', line = [], ring = null, side = -1, hint = null, best = { score: 0, top: 0 }, touch = -1, lastBig = 0;
const wide = () => innerWidth >= innerHeight;

// ---- drawing ----
const pic = new Image(), cv = $('#board canvas'), g = cv.getContext('2d'), SHEET = 192; pic.src = 'art/patches.webp';
let S = 0, M = 0, patches = new Map(), labels = new Map(), tiles = [], ghosts = [], asked = false;
const HOLD = 170, easeOut = t => 1 - (1 - t) ** 3, easeIn = t => t * t * (3 - 2 * t), clamp = t => Math.max(0, Math.min(1, t));
/** The felt label with the number, on its own: it also goes over the thread. */
function drawLabel(c, e, x, y, s) {
  c.drawImage(pic, 0, 3 * SHEET, SHEET, SHEET, x - s * .06, y - s * .07, s * 1.12, s * 1.14); const t = label(e); let f = s * .45; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#2b2438';
  const font = () => { c.font = `900 ${f}px Sew, "Arial Rounded MT Bold", sans-serif`; }; font(); const most = s * .64, w = c.measureText(t).width; if (w > most) { f *= most / w; font(); }
  c.fillText(t, x + s / 2, y + s * .5 + f * .05);
  if (Math.floor((e - 1) / 12) % 2) { c.strokeStyle = '#2b2438'; c.lineWidth = s * .03; c.beginPath(); c.roundRect(x + s * .16, y + s * .23, s * .68, s * .54, s * .18); c.stroke(); } // the fabrics start again after 4096: a dark edge tells 8192 from 2
}
function drawPatch(c, e, x, y, s) { const k = (e - 1) % 12; c.drawImage(pic, k % 4 * SHEET, (k >> 2) * SHEET, SHEET, SHEET, x, y, s, s); drawLabel(c, e, x, y, s); }
function baked(map, e, draw) { let b = map.get(e); if (!b) { if (map.size > 40) map.clear(); b = document.createElement('canvas'); b.width = b.height = Math.max(1, Math.round(S)); draw(b.getContext('2d'), e, 0, 0, b.width); map.set(e, b); } return b; }
/** Small pictures of patches in the panel and on the cards. */
function show(canvas, list) { const s = 160; canvas.width = s * list.length; canvas.height = s; if (!pic.naturalWidth) return; const c = canvas.getContext('2d'); list.forEach((e, i) => drawPatch(c, e, i * s, 0, s)); }

function layout() {
  if (q && wide() !== q.w > q.h) { q.turn(); drop(); ring = null; side = -1; hint = null; settle(); save(); }
  const box = $('#board'), W = box.clientWidth, H = box.clientHeight, r = TV ? 1 : Math.min(devicePixelRatio || 1, 2.5), w = q?.w || (wide() ? 7 : 5), h = q?.h || (wide() ? 5 : 7);
  const cell = Math.floor(Math.min(W / (w + .16), H / (h + .16)) * r); M = Math.round(cell * .08); if (cell !== S) { patches.clear(); labels.clear(); } S = cell;
  cv.width = S * w + M * 2; cv.height = S * h + M * 2; cv.style.width = cv.width / r + 'px'; cv.style.height = cv.height / r + 'px'; cv.style.left = (W - cv.width / r) / 2 + 'px'; cv.style.top = (H - cv.height / r) / 2 + 'px'; wake();
}
const still = (i, e) => ({ e, x: i % q.w, y: Math.floor(i / q.w), x0: 0, y0: 0, t: 0, long: 0, was: 0, pop: 0 });
/** Every patch where the rules have it, with nothing moving. */
function settle() { tiles = q.cells.map((e, i) => still(i, e)); ghosts = []; wake(); }
function wake() { if (!asked) { asked = true; requestAnimationFrame(paint); } }
function paint(now) {
  asked = false; if (!q || !pic.naturalWidth || !S) return; let busy = false; g.clearRect(0, 0, cv.width, cv.height);
  const at = (x, y) => [M + x * S, M + y * S], inLine = new Set(line);
  const put = (b, x, y, k = 1) => { const [X, Y] = at(x, y), s = S * k; g.drawImage(b, X + (S - s) / 2, Y + (S - s) / 2, s, s); };
  tiles.forEach((t, i) => {
    const p = t.long ? clamp((now - t.t) / t.long) : 1, k = easeOut(p); if (p < 1) busy = true;
    let size = 1, e = t.e; if (t.pop) { const d = (now - t.pop) / 260; if (d < 0) { e = t.was; busy = true; } else if (d < 1) { size = 1 + .16 * Math.sin(Math.PI * d); busy = true; } else t.pop = 0; }
    if (!inLine.has(i)) put(baked(patches, e, drawPatch), t.long ? t.x0 + (t.x - t.x0) * k : t.x, t.long ? t.y0 + (t.y - t.y0) * k : t.y, size);
  });
  ghosts = ghosts.filter(o => now < o.t + o.long); for (const o of ghosts) { busy = true; const k = easeIn(clamp((now - o.t) / o.long)); g.globalAlpha = o.fade ? 1 - k : 1; put(baked(patches, o.e, drawPatch), o.x + (o.X - o.x) * k, o.y + (o.Y - o.y) * k, 1 - .35 * k); } g.globalAlpha = 1;
  const mark = (i, color, dash = []) => { const [x, y] = at(i % q.w, Math.floor(i / q.w)), d = S * .035; g.lineJoin = 'round'; for (const [c, w] of [['#2b2438', .1], [color, .055]]) { g.strokeStyle = c; g.lineWidth = S * w; g.setLineDash(c === color ? dash : []); g.beginPath(); g.roundRect(x + d, y + d, S - d * 2, S - d * 2, S * .16); g.stroke(); } g.setLineDash([]); };
  if (line.length) { // the picked patches, the thread through them, and their numbers on top
    for (const i of line) put(baked(patches, q.cells[i], drawPatch), i % q.w, Math.floor(i / q.w), 1.04); for (const i of line) mark(i, '#fff');
    const path = () => { g.beginPath(); line.forEach((i, n) => { const [x, y] = at(i % q.w + .5, Math.floor(i / q.w) + .5); n ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); }; g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#2b2438'; g.lineWidth = S * .23; path(); g.strokeStyle = '#fdf5e2'; g.lineWidth = S * .16; path(); g.strokeStyle = '#c4333a'; g.lineWidth = S * .075; g.setLineDash([S * .13, S * .15]); path(); g.setLineDash([]); g.lineCap = 'butt';
    for (const i of line) put(baked(labels, q.cells[i], drawLabel), i % q.w, Math.floor(i / q.w), 1.04);
  }
  if (hint) for (const i of hint) mark(i, '#fff', [S * .12, S * .1]);
  if (ring !== null && side < 0) mark(ring, '#ffd257');
  if (busy) wake();
}

// ---- words and numbers beside the board ----
function words() {
  const n = line.length, s = $('#say'); s.textContent = '';
  if (n > 1) { s.append(`${n} patches make`); const b = document.createElement('b'); b.textContent = label(q.makes(line)); s.append(b); }
  else if (news) s.append(news);
  else if (q.state() === 'stuck') s.append('No matches left. Shake the quilt!');
  else if (n) s.append(TV || ring !== null ? 'Add matching neighbors. OK again to sew' : 'Now a matching neighbor');
  else if (q.score < 60) s.append(TV || ring !== null ? 'OK starts a line on a number that touches its twin' : 'Drag a line through matching numbers');
}
let news = '', newsOff = 0; const tell = t => { news = t; clearTimeout(newsOff); newsOff = setTimeout(() => { news = ''; if (q) words(); }, 3200); };
function panel() {
  $('#score').textContent = q.score > 1e9 ? label(Math.floor(Math.log2(q.score))) : q.score.toLocaleString('en-US'); const b = Math.max(best.score, q.score); $('#best').textContent = b > 1e9 ? label(Math.floor(Math.log2(b))) : b.toLocaleString('en-US');
  if (lastBig !== q.top) { lastBig = q.top; show($('#next canvas'), [q.top + 1]); }
  const u = $('#undo'), k = $('#shake'); u.disabled = !q.before || q.undos < 1; k.disabled = q.shakes < 1; u.lastChild.textContent = q.undos; k.lastChild.textContent = q.shakes === Infinity ? '' : q.shakes; k.lastChild.hidden = q.shakes === Infinity;
  k.classList.toggle('on', side === 1); u.classList.toggle('on', side === 0); words();
}
const save = () => { if (q.over) store.drop('quilt-' + q.level); else store.set('quilt-' + q.level, q.save()); };
function record() { if (q.score > best.score || q.top > best.top) { best = { score: Math.max(best.score, q.score), top: Math.max(best.top, q.top) }; store.set('best-' + q.level, best); } }

// ---- playing ----
let idle = 0; function stir() { clearTimeout(idle); if (hint) { hint = null; wake(); } idle = setTimeout(() => { if (mode === 'play' && !line.length) { hint = q.pair(); wake(); } }, 12000); }
function drop() { line = []; touch = -1; wake(); }
/** Puts patch i on the line, or takes the last one off when it is the one before. */
function link(i) {
  if (line.length > 1 && i === line.at(-2)) { line.pop(); sound.unlink(line.length - 1); words(); wake(); return true; }
  if (!q.canLink(line, i)) return false; if (!line.length) news = ''; line.push(i); sound.link(line.length - 1); words(); wake(); return true;
}
function sew() {
  const l = line, old = q.cells.slice(), w = q.w, r = q.sew(l); drop(); if (!r) { panel(); return false; }
  const now = performance.now(), X = i => i % w, Y = i => Math.floor(i / w), end = l.at(-1);
  ghosts = [...l.slice(0, -1).map(i => ({ e: old[i], x: X(i), y: Y(i), X: X(end), Y: Y(end), t: now, long: HOLD })), ...r.swept.map(i => ({ e: old[i], x: X(i), y: Y(i), X: X(i), Y: Y(i), t: now, long: HOLD * 2, fade: true }))];
  const wait = HOLD + (r.swept.length ? HOLD : 0);
  tiles = q.cells.map((e, i) => { const f = r.from[i], y0 = f < 0 ? f : Y(f), t = still(i, e); if (y0 !== t.y) Object.assign(t, { x0: t.x, y0, t: now + wait, long: 150 + 90 * Math.sqrt(t.y - y0) }); if (i === r.at) Object.assign(t, { was: old[end], pop: now + HOLD }); return t; });
  sound.sew(l.length); if (r.best) { sound.best(); tell(r.swept.length ? `New: ${label(r.e)}! The smallest patches retire` : `You made ${label(r.e)}!`); }
  record(); after(); return true;
}
function after() { const s = q.state(); save(); stir(); panel(); wake(); if (s === 'over') { mode = 'over'; setTimeout(() => { if (mode === 'over') finish(); }, 1300); } }
function shake() {
  if (mode !== 'play') return; drop(); const w = q.w, from = q.shake(); if (!from) return sound.no(); const now = performance.now(); ghosts = [];
  tiles = q.cells.map((e, i) => Object.assign(still(i, e), { x0: from[i] % w, y0: Math.floor(from[i] / w), t: now, long: 420 })); news = ''; sound.shake(); after(); if (q.shakes < 1 && side === 1) { side = -1; panel(); }
}
function undo() { if (mode !== 'play') return; drop(); if (!q.undo()) return sound.no(); if (wide() !== q.w > q.h) q.turn(); news = ''; sound.unlink(1); settle(); save(); stir(); panel(); if (side === 0) { side = -1; panel(); } }
$('#undo').onclick = undo; $('#shake').onclick = shake; $('#pause').onclick = () => rest();

// ---- a finger or a mouse ----
function under(ev) { // which patch: a circle inside each one, so a slanted line doesn't catch the corners it passes
  const b = cv.getBoundingClientRect(), k = cv.width / b.width, x = ((ev.clientX - b.left) * k - M) / S, y = ((ev.clientY - b.top) * k - M) / S, cx = Math.floor(x), cy = Math.floor(y);
  if (cx < 0 || cy < 0 || cx >= q.w || cy >= q.h) return -1; return line.length && Math.hypot(x - cx - .5, y - cy - .5) > .42 ? -1 : cy * q.w + cx;
}
let lx = 0, ly = 0;
cv.addEventListener('pointerdown', ev => {
  if (mode !== 'play' || touch >= 0 || ev.button) return; ev.preventDefault(); sound.open(); stir(); drop(); ring = null; side = -1; touch = ev.pointerId; lx = ev.clientX; ly = ev.clientY; try { cv.setPointerCapture(touch); } catch { /* already lifted */ } const i = under(ev); if (i >= 0) link(i);
});
cv.addEventListener('pointermove', ev => {
  if (ev.pointerId !== touch || !line.length) return; stir(); const d = Math.hypot(ev.clientX - lx, ev.clientY - ly), n = Math.max(1, Math.ceil(d / (cv.clientWidth / q.w * .2))); // a quick finger skips ahead: look along its way too
  for (let k = 1; k <= n; k++) { const i = under({ clientX: lx + (ev.clientX - lx) * k / n, clientY: ly + (ev.clientY - ly) * k / n }); if (i >= 0 && i !== line.at(-1)) link(i); } lx = ev.clientX; ly = ev.clientY;
});
cv.addEventListener('pointerup', ev => { if (ev.pointerId !== touch) return; touch = -1; if (line.length > 1) sew(); else { drop(); words(); } });
for (const k of ['pointercancel', 'lostpointercapture']) cv.addEventListener(k, ev => { if (ev.pointerId === touch) { drop(); words(); } });
addEventListener('contextmenu', e => e.preventDefault());

// ---- cards ----
const CARDS = { title: $('#title'), rest: $('#rest'), end: $('#end') };
let focus = null;
function open(name) {
  mode = name; drop(); clearTimeout(idle); hint = null; for (const [k, c] of Object.entries(CARDS)) c.hidden = k !== name;
  for (const b of document.querySelectorAll('[data-act=sound]')) b.textContent = set.sound ? 'Sound: on' : 'Sound: off';
  aim(name === 'play' ? null : CARDS[name].querySelector('.big'));
}
const keys = { seen: TV }; // the ring on a button only shows once somebody uses keys
function aim(b) { focus?.classList.remove('on'); focus = b; if (b && keys.seen) b.classList.add('on'); }
function title() {
  open('title'); const saved = Quilt.from(store.get('quilt-' + set.level)); for (const b of document.querySelectorAll('[data-level]')) b.classList.toggle('sel', b.dataset.level === set.level);
  $('[data-act=go]').textContent = saved ? 'Keep sewing' : 'Play'; $('#title [data-act=fresh]').hidden = !saved; show($('#title canvas'), [1, 1, 2, 3]);
  $('#how').textContent = TV ? 'Link matching numbers that touch. They sew into one bigger number.' : 'Drag through matching numbers. They sew into one bigger number.';
}
function begin(fresh) {
  best = bestOf(set.level); q = (!fresh && Quilt.from(store.get('quilt-' + set.level))) || new Quilt(set.level, { wide: wide() }); lastBig = 0; news = ''; side = -1; ring = TV || keys.seen ? q.w * (q.h >> 1) + (q.w >> 1) : null; open('play'); layout(); settle(); after();
}
function rest() { if (mode !== 'play') return; save(); open('rest'); }
function finish() {
  open('end'); const old = store.get('last-' + q.level) || 0, record = q.score >= best.score && q.score > 0; store.set('last-' + q.level, q.score); show($('#end canvas'), [q.top]); $('#made').textContent = `Biggest patch: ${label(q.top)}`; $('#total').textContent = q.score.toLocaleString('en-US');
  $('#was').textContent = record ? 'Your best quilt yet!' : q.score > old && old ? 'Better than last time!' : `Best: ${best.score.toLocaleString('en-US')}`; sound.end();
}
function act(a) {
  sound.open(); if (a !== 'sound') sound.pick();
  if (a === 'go') begin(false); else if (a === 'fresh') begin(true); else if (a === 'resume') { open('play'); stir(); words(); } else if (a === 'title') title();
  else if (a === 'sound') { set.sound = !set.sound; sound.on = set.sound; store.set('set', set); if (set.sound) sound.pick(); const at = focus; open(mode); aim(at); }
}
document.addEventListener('click', ev => {
  const b = ev.target.closest('.card button'); if (!b) return; if (b.dataset.act) return act(b.dataset.act);
  set.level = b.dataset.level; store.set('set', set); sound.pick(); title(); if (!ev.isTrusted) aim(b); // (from the remote: the ring stays on the level)
});

// ---- the remote and a keyboard ----
const WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function near(way) { // the nearest button that way
  const mid = e => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [fx, fy] = mid(focus); let to = null, least = 1e9;
  for (const b of CARDS[mode].querySelectorAll('button')) if (b !== focus && b.offsetWidth) { const [x, y] = mid(b), along = (x - fx) * way[0] + (y - fy) * way[1], off = Math.abs((x - fx) * way[1]) + Math.abs((y - fy) * way[0]), d = along + off * .5; if (along > 4 && off < innerWidth * (way[1] ? .5 : .05) && d < least) { least = d; to = b; } }
  if (to) aim(to);
}
function press(key) {
  const way = WAY[key], ok = key === 'Enter' || key === ' ' || key === 'Select'; if (!way && !ok) return false;
  const first = !keys.seen; keys.seen = true; sound.open();
  if (mode !== 'play') { if (!CARDS[mode]) return true; if (!focus?.classList.contains('on')) { aim(focus); if (first && way) return true; } if (way) near(way); else focus.click(); return true; }
  stir(); if (ring === null) { ring = q.w * (q.h >> 1) + (q.w >> 1); words(); wake(); if (way) return true; }
  const out = wide() ? 'ArrowRight' : 'ArrowDown', back = wide() ? 'ArrowLeft' : 'ArrowUp', buttons = [$('#undo'), $('#shake')];
  if (side >= 0) { if (key === back) side = -1; else if (ok) { buttons[side].disabled ? sound.no() : buttons[side].click(); } else { const n = side + (key === 'ArrowDown' || key === 'ArrowRight' ? 1 : -1); if (key !== out && buttons[n]) side = n; } panel(); wake(); return true; }
  if (way) { const x = ring % q.w + way[0], y = Math.floor(ring / q.w) + way[1]; if (x >= 0 && y >= 0 && x < q.w && y < q.h) ring = y * q.w + x; else if (key === out && !line.length) { side = q.state() === 'stuck' ? 1 : 0; panel(); } wake(); }
  else if (ring === line.at(-1)) { if (line.length > 1) { sew(); } else { sound.unlink(0); drop(); words(); } } else if (!link(ring)) sound.no();
  return true;
}
/** Back: lets go of the line, then pauses. False on the title, so the TV app can close. */
function back() {
  if (mode === 'title') return false; if (mode === 'over') return true;
  if (mode === 'play') { if (line.length && touch < 0) { sound.unlink(0); drop(); words(); return true; } rest(); return true; }
  if (mode === 'rest') { act('resume'); return true; } title(); return true;
}
window.smBack = back;
window.onRemoteKey = (player, key, down) => { if (!down) return; if (key === 'Back' || key === 'Escape') back(); else press(key); }; // everybody shares one line, so it doesn't matter whose remote it is
addEventListener('keydown', ev => { if (ev.ctrlKey || ev.metaKey || ev.altKey) return; if (ev.key === 'Escape' || ev.key === 'Backspace' || ev.key === 'GoBack') { if (back()) ev.preventDefault(); } else if (WAY[ev.key] || !ev.repeat) { if (press(ev.key)) ev.preventDefault(); } else if (ev.key === 'Enter' || ev.key === ' ') ev.preventDefault(); });

document.addEventListener('visibilitychange', () => { if (document.hidden) { if (q && mode === 'play') { drop(); save(); words(); } sound.sleep(); } else { if (set.sound) sound.open(); wake(); } });
addEventListener('resize', layout); new ResizeObserver(layout).observe($('#board'));
/** Behind the title: the saved quilt, or a new one. */
const look = () => { q = Quilt.from(store.get('quilt-' + set.level)) || new Quilt(set.level, { wide: wide() }); best = bestOf(set.level); layout(); settle(); panel(); show($('#title canvas'), [1, 1, 2, 3]); };
Promise.all([pic.decode().catch(() => {}), document.fonts?.load('900 40px Sew', '0123456789KMBT').catch(() => {})]).then(() => { patches.clear(); labels.clear(); if (mode === 'title') look(); else { lastBig = 0; panel(); wake(); } });
title();
if (/#.*\bfps\b/.test(flags)) { const f = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'fps' })); let n = 0, t0 = performance.now(); const tick = t => { n++; if (t - t0 > 1000) { f.textContent = Math.round(n * 1000 / (t - t0)) + ' fps'; n = 0; t0 = t; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }
window.__sew = { get q() { return q; }, get mode() { return mode; }, get line() { return line.slice(); }, get ring() { return ring; }, get side() { return side; }, get hint() { return hint; }, cv, sound, load(s) { q = Quilt.from(s); lastBig = 0; layout(); settle(); after(); }, spot: i => { const b = cv.getBoundingClientRect(), k = b.width / cv.width; return [b.left + (M + (i % q.w + .5) * S) * k, b.top + (M + (Math.floor(i / q.w) + .5) * S) * k]; } }; // for the tests
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && location.hostname !== 'localhost') navigator.serviceWorker.register('sw.js').catch(() => {});
