// Skewer Crew: the page. It draws the night from rules.js and turns touches, mouse and keys into the rules' small actions.
// The rules never call into this file; it reads the night and the events the rules left behind.
//
// #fast plays a 40 second night, #bots lets the bots run every station (both for testing). Saves are under sc- keys.
(function () {
'use strict';
const R = window.SCRules, A = window.SCArt, $ = id => document.getElementById(id);
const SOLO = !!window.SC_SOLO; // a single-file copy has no game room to go back to
const SAUCE = { sweet: '🍯', spicy: '🌶️', plain: '🧂' };
const NAME = { chicken: 'Chicken', corn: 'Corn', mushroom: 'Mushroom', sweet: 'Honey', spicy: 'Chilli', plain: 'Salt' };
const FACE = ['😐', '🙂', '😄'], HATS = ['🎩', '👒', '🧢', '👑', '🎓', '🌻', '🎀', '🍀'];
const COATS = ['#5a5468', '#6b6478', '#7b7488']; // greys on purpose: a coat colour would look like it means something
const STATION = {
  prep: { icon: '🔪', name: 'Chop', did: n => n + ' chopped' }, grill: { icon: '🔥', name: 'Grill', did: n => n + ' grilled' },
  sauce: { icon: '🖌️', name: 'Sauce', did: n => n + ' brushed' }, serve: { icon: '🍽️', name: 'Serve', did: n => n + ' served' },
};
const ST = R.STATIONS, YOU = '<span class="you-tag">YOU</span>';
const em = (pic, cls = '') => `<span class="em ${cls}">${pic}</span>`;
const BURST = (cls, n = 14, inner = 27) => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, r = i % 2 ? inner : 49; return (i ? 'L' : 'M') + (50 + r * Math.cos(a)).toFixed(1) + ' ' + (50 + r * Math.sin(a)).toFixed(1); }).join('')}Z"/></svg>`;
const RAYS = BURST('rays'), GLINT = BURST('burst', 10, 33);

const flags = { fast: location.hash === '#fast', bots: location.hash === '#bots' };
const NIGHT_LENGTH = flags.fast ? 40 : R.TUNE.night;
let night = null, paused = false, choice = 'prep', screenName = 'home'; // screenName: home | play | card

// --- small things kept between visits (may be unavailable) ---
const keep = { get(k) { try { return localStorage.getItem('sc-' + k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem('sc-' + k, v); } catch (_) { /* not available here */ } } };
let muted = keep.get('mute') === '1';
const taught = new Set((keep.get('taught') || '').split(',').filter(s => ST.includes(s))); // stations where the guiding hand is done

/* ---------- Sound: tiny blips, started from a tap ---------- */
const sound = (() => {
  let ctx = null;
  const ready = () => !muted && ctx && ctx.state === 'running';
  function wake() {
    try {
      if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); }
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    } catch (_) { ctx = null; }
  }
  function tone(freq, len, o = {}) {
    if (!ready()) return;
    try {
      const t = ctx.currentTime + (o.at || 0), osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(freq, t);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(g).connect(ctx.destination); osc.start(t); osc.stop(t + len + 0.02);
    } catch (_) { /* sound is optional */ }
  }
  function hiss(len, freq, vol = 0.07) {
    if (!ready()) return;
    try {
      const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.buffer = buf; s.connect(f).connect(g).connect(ctx.destination); s.start();
    } catch (_) { /* sound is optional */ }
  }
  return {
    wake,
    pick: () => tone(420, 0.09, { type: 'triangle' }),
    chop: neat => { tone(neat ? 300 : 210, 0.07, { type: 'triangle', to: 90, vol: 0.25 }); hiss(0.05, 1800, 0.12); },
    no: () => { tone(240, 0.12, { type: 'triangle' }); tone(200, 0.14, { type: 'triangle', at: 0.1 }); },
    sizzle: () => hiss(0.55, 4200, 0.1),
    ding: () => tone(1175, 0.35, { vol: 0.09 }),
    dab: i => { hiss(0.09, 900, 0.09); tone(330 + i * 70, 0.08, { vol: 0.06 }); },
    perfect: () => [784, 988, 1319].forEach((f, i) => tone(f, 0.22, { at: i * 0.07, vol: 0.09 })),
    coin: () => { tone(988, 0.08, { vol: 0.07, type: 'square' }); tone(1319, 0.25, { at: 0.07, vol: 0.06, type: 'square' }); },
    hello: () => { tone(523, 0.1, { vol: 0.05 }); tone(659, 0.14, { at: 0.09, vol: 0.05 }); },
    rush: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { at: i * 0.13, vol: 0.09, type: 'triangle' })),
    star: i => tone(659 * Math.pow(1.26, i), 0.45, { vol: 0.12, type: 'triangle' }),
  };
})();

/* ---------- The parts of the stall that never change ---------- */
const moonAt = p => [6 + p * 88, 80 - Math.sin(p * Math.PI) * 46]; // percent of the sky box
function buildScene() {
  document.body.insertAdjacentHTML('afterbegin', A.DEFS);
  const h = (i, k) => { const v = Math.sin(i * k + 1.7) * 9301.7; return v - Math.floor(v); };
  $('skyStars').innerHTML = Array.from({ length: 46 }, (_, i) => `<circle class="star" cx="${h(i, 12.9898) * 400}" cy="${h(i, 78.233) * 215}" r="${0.6 + (i % 4) * 0.35}" style="animation-delay:-${(i * 0.37) % 4}s"/>`).join('');
  $('farStalls').innerHTML = [[8, 238, 40], [66, 246, 32], [116, 236, 46], [190, 244, 36], [244, 234, 48], [312, 243, 34], [356, 236, 42]].map(([x, y, w], i) =>
    `<path d="M${x} ${y}l${w / 2} -14l${w / 2} 14z" fill="${['#4a2c5e', '#3c2a63', '#46305f'][i % 3]}"/><rect x="${x + 3}" y="${y}" width="${w - 6}" height="34" fill="#38214d"/><rect x="${x + 6}" y="${y + 5}" width="${w - 12}" height="13" rx="2" fill="#f3d9a4" opacity=".55"/>`).join('');
  // the string of lights hangs in soft loops under the beam
  $('lights').innerHTML = Array.from({ length: 25 }, (_, i) => { const p = i / 24, loop = (p * 4) % 1; return `<i class="bulb" style="left:${2 + p * 95}cqw;top:calc(${(Math.sin(loop * Math.PI) * 3).toFixed(2)}*var(--v));animation-delay:-${(i * 0.7) % 3}s"></i>`; }).join('');
  $('lanterns').innerHTML = [2.5, 26, 50, 74, 97.5].map((x, i) => `<div class="lantern" style="left:${x}cqw;animation-delay:-${i * 1.3}s"><div class="halo"></div>
    <svg viewBox="0 0 40 58"><path d="M20 0V9" stroke="#3d1f12" stroke-width="2.500"/><rect x="12" y="8" width="16" height="5" rx="2" fill="#3d1f12"/><ellipse cx="20" cy="29" rx="18" ry="17" fill="#f7e3bd"/><ellipse cx="20" cy="29" rx="9" ry="17" fill="#fff" opacity=".5"/><path d="M4 22H36M2 29H38M4 36H36" stroke="#b59768" stroke-width="1.800"/><rect x="12" y="45" width="16" height="5" rx="2" fill="#3d1f12"/><path d="M17 50V58M20 50V58M23 50V58" stroke="#f7e3bd" stroke-width="1.800"/></svg></div>`).join('');
  // the dotted path of the moon, with a lantern where the rush begins
  const [mx, my] = moonAt(1 - R.TUNE.rushPart);
  $('sky').insertAdjacentHTML('afterbegin', Array.from({ length: 15 }, (_, i) => { const [x, y] = moonAt(i / 14); return `<i style="left:${x}%;top:${y}%"></i>`; }).join('') + `<span class="em mark" style="left:${mx}%;top:${my}%">🏮</span>`);
  $('tPlates').innerHTML = [0, 1, 2, 3].map(i => `<div class="t-plate" style="left:${(i % 2) * 53}%;top:${i < 2 ? -8 : 50}%"></div>`).join('');
  $('tabs').innerHTML = ST.map((k, i) => `<button class="tab" data-tab="${k}" aria-label="${STATION[k].name} station, key ${i + 1}"><span class="nm">${em(STATION[k].icon, 'big-ic')}${STATION[k].name}</span><span class="lo"><span class="who"></span><span class="pips"></span></span></button>`).join('');
}

/* ---------- Where things are in the stall view (measured again only when the size changes) ---------- */
let spotAt = null;
function measure() {
  const tv = $('tv').getBoundingClientRect(), c = {};
  if (!tv.width) return;
  for (const el of document.querySelectorAll('#counter .st[data-st]')) {
    const r = el.getBoundingClientRect(), z = el.querySelector('.zone').getBoundingClientRect();
    c[el.dataset.st] = { x: r.left - tv.left, w: r.width, zx: z.left - tv.left, zy: z.top - tv.top, zw: z.width, zh: z.height };
  }
  const k = $('counter').getBoundingClientRect(), j = $('jar').getBoundingClientRect();
  spotAt = { w: tv.width, h: tv.height, st: c, beltY: k.top - tv.top + k.height * 0.655, jar: [j.left - tv.left + j.width / 2, j.top - tv.top + j.height * 0.55],
    plates: [...document.querySelectorAll('.t-plate')].map(p => { const r = p.getBoundingClientRect(); return [r.left - tv.left + r.width / 2, r.top - tv.top + r.height / 2, r.width]; }) };
  seen.clear();
}
const custX = spot => 1.6 + spot * 24.2 + 12.1; // centre, percent of the view's width

/* ---------- Redraw helpers: only touch the page when something changed ---------- */
const seen = new Map();
function put(el, key, html) { if (seen.get(key) === html) return false; seen.set(key, html); el.innerHTML = html; return true; }
function setClass(el, name, on) { if (el.classList.contains(name) !== !!on) el.classList.toggle(name, !!on); }
function replay(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
const at = (x, y, extra = '') => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ${extra}`;
// how far along a skewer is, as options for the drawing
const look = it => ({ stick: !['todo', 'board', 'help'].includes(it.at), marks: ['to-sauce', 'sauce', 'to-serve', 'pass', 'plate'].includes(it.at), sauce: ['to-serve', 'pass', 'plate'].includes(it.at) ? it.sauce : null });
const wish = (it, o) => A.icon(it.food, o || { stick: true }) + em(SAUCE[it.sauce]); // one ordered item: the skewer and its sauce

/* ---------- The stall view ---------- */
const people = new Map(), tokens = new Map();
let jarShown = 0;
function drawTv() {
  if (!spotAt) measure();
  if (!spotAt) return;
  const n = night, S = spotAt, sky = $('sky'), [mx, my] = moonAt(Math.min(1, n.t / n.len));
  $('moon').style.transform = at(mx / 100 * sky.clientWidth, my / 100 * sky.clientHeight);
  setClass($('tv'), 'rush', n.rush && n.phase !== 'over');
  for (const c of n.customers) {
    let el = people.get(c.ticket);
    if (!el) {
      el = document.createElement('div'); el.className = 'cust'; el.style.transform = `translateX(${S.w * 1.02}px)`;
      el.innerHTML = '<div class="bubble"></div><div class="fig"></div>';
      $('folkTv').append(el); people.set(c.ticket, el); void el.offsetWidth;
    }
    const x = `translateX(${(c.spot * 0.242 * S.w).toFixed(1)}px)`, h = c.hat % HATS.length;
    if (el.style.transform !== x) el.style.transform = x;
    put(el.firstChild, 'b' + c.ticket, R.ticketItems(n, c.ticket).map(i => `<div class="chip ${i.at === 'plate' ? 'done' : ''}">${wish(i)}</div>`).join(''));
    put(el.lastChild, 'f' + c.ticket, `<div class="coat" style="background:${COATS[h % COATS.length]}"></div><div class="face em">${FACE[R.smileOf(c)]}</div><div class="hat em">${HATS[h]}</div>${A.ticket(c.ticket)}`);
  }
  for (const [t, el] of people) if (!R.customerOf(n, t)) { // served: walk away happy
    people.delete(t); seen.delete('b' + t); seen.delete('f' + t);
    el.classList.add('away'); el.firstChild.style.visibility = 'hidden';
    const f = el.querySelector('.face'), stub = el.querySelector('.stub'); if (f) f.textContent = '😋'; if (stub) stub.remove();
    el.style.transform += ` translate(-${S.w * 0.16}px,4%) scale(.8)`; el.style.opacity = 0;
    setTimeout(() => el.remove(), 1200);
  }
  const live = new Set(), line = st => (st === 'serve' ? n.serve.tray : n[st].queue).concat(n.items.filter(i => i.at === 'to-' + st).map(i => i.id));
  const queued = { grill: line('grill'), sauce: line('sauce'), serve: line('serve') };
  for (const it of n.items) {
    if (it.at === 'todo') continue;
    live.add(it.id);
    let el = tokens.get(it.id);
    if (!el) { el = document.createElement('div'); el.className = 'tok'; $('toks').append(el); tokens.set(it.id, el); }
    const slot = it.at === 'slot' ? n.grill.slots.find(s => s && s.item === it.id) : null, hot = slot && slot.cook >= R.TUNE.cook, o = look(it);
    if (slot && slot.side) o.marks = true;
    put(el, 'k' + it.id, (hot ? GLINT : '') + A.icon(it.food, o) + (o.sauce ? em(SAUCE[it.sauce]) : ''));
    const [x, y, size] = tokenSpot(n, it, queued), tr = at(x, y, `scale(${size})`);
    if (el.dataset.tr !== tr) { el.dataset.tr = tr; el.style.transform = tr; }
  }
  for (const [id, el] of tokens) if (!live.has(id)) { tokens.delete(id); seen.delete('k' + id); el.style.opacity = 0; el.style.transform += ' translateY(-120%)'; setTimeout(() => el.remove(), 700); }
  document.querySelectorAll('.t-plate').forEach((p, i) => setClass(p, 'on', n.customers.some(c => c.plate === i && c.ready !== null)));
  for (const el of document.querySelectorAll('#counter .st[data-st]')) {
    const st = el.dataset.st, you = n.crew[st] === 'you'; setClass(el, 'you', you);
    put(el.querySelector('.sign'), 'sign' + st, em(STATION[st].icon) + (you ? YOU + (n.helping[st] > 0 ? em('🤖') : '') : em('🤖')));
  }
  if (seen.get('jar') !== jarShown) { // the jar fills up as the tips come in
    seen.set('jar', jarShown); $('jarnum').textContent = jarShown;
    $('fill').style.transform = `translateY(${(1 - Math.min(1, jarShown / R.starGoals(n)[2])) * 50 + (jarShown ? 0 : 6)}px)`;
  }
}
function tokenSpot(n, it, queued) {
  const S = spotAt.st;
  if (it.at === 'board') return [S.prep.zx + S.prep.zw / 2, S.prep.zy + S.prep.zh * 0.58, 1];
  if (it.at === 'help') { const s = S[n.help.prep && n.help.prep.item === it.id ? 'prep' : 'sauce']; return [s.x + s.w * 0.75, spotAt.beltY, 0.75]; }
  if (it.at === 'slot') { const k = n.grill.slots.findIndex(s => s && s.item === it.id); return [S.grill.zx + S.grill.zw * (k ? 0.72 : 0.28), S.grill.zy + S.grill.zh * 0.5, 1]; }
  if (it.at === 'sauce' && n.sauce.cur && n.sauce.cur.item === it.id) return [S.sauce.zx + S.sauce.zw / 2, S.sauce.zy + S.sauce.zh * 0.66, 1];
  if (it.at === 'plate') {
    const [x, y, w] = spotAt.plates[R.customerOf(n, it.ticket).plate % 4], its = R.ticketItems(n, it.ticket), i = its.indexOf(it);
    return [x + (i - (its.length - 1) / 2) * w * 0.31, y, 0.62];
  }
  // waiting in line on the belt, the first one nearest to the station
  const st = it.at === 'pass' ? 'serve' : it.at.replace('to-', ''), q = queued[st] || [], i = Math.max(0, q.indexOf(it.id)), s = S[st], step = Math.min(0.29, 0.86 / Math.max(1, q.length));
  return [s.x + s.w * (0.88 - i * step), spotAt.beltY, 0.8];
}
function flyCoins(spot, tip) {
  if (!spotAt) { jarShown = night.tips; return; }
  const from = [custX(spot) / 100 * spotAt.w, spotAt.h * 0.6], to = spotAt.jar, tv = $('tv'), C = 'translate(-50%,-50%) ';
  const p = document.createElement('div'); p.className = 'plus'; p.textContent = '+' + tip; tv.append(p);
  p.animate([{ transform: at(from[0], from[1], C + 'scale(.4)'), opacity: 0 }, { transform: at(from[0], from[1] - 30, C + 'scale(1.15)'), opacity: 1, offset: 0.25 }, { transform: at(from[0], from[1] - 46, C), opacity: 1, offset: 0.75 }, { transform: at(from[0], from[1] - 60, C), opacity: 0 }], 1500).onfinish = () => p.remove();
  const many = Math.min(7, 2 + Math.floor(tip / 6)), start = jarShown, end = night.tips, mine = night;
  for (let i = 0; i < many; i++) {
    const c = document.createElement('div'); c.className = 'coin em'; c.textContent = '🪙'; c.style.opacity = 0; tv.append(c);
    const mx = (from[0] + to[0]) / 2, my = Math.min(from[1], to[1]) - spotAt.h * (0.12 + 0.03 * (i % 3));
    c.animate([{ transform: at(from[0], from[1], C + 'scale(.5)'), opacity: 1 }, { transform: at(mx, my, C + 'rotate(200deg)'), opacity: 1 }, { transform: at(to[0], to[1], C + 'scale(.6) rotate(380deg)'), opacity: 1 }], { duration: 750, delay: i * 80, easing: 'ease-in-out' }).onfinish = () => {
      c.remove(); if (night === mine && jarShown < end) jarShown = Math.max(jarShown, Math.round(start + (end - start) * (i + 1) / many));
      replay($('jar'), 'bump'); if (i === 0) sound.coin();
    };
  }
}
let bannerTimer = 0;
function banner(html) { const b = $('banner'); b.innerHTML = html; b.classList.add('on'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('on'), 2600); }

/* ---------- Your station ---------- */
let shown = null; // the station whose view is on the page
const mine = () => ST.find(s => night.crew[s] === 'you') || null;
const MATE = '<div class="mate" id="mate" aria-hidden="true"></div>';
const tools = (act, list, pic) => `<div class="tools">${list.map(f => `<button class="tool" data-act="${act}" data-v="${f}" aria-label="${NAME[f]}">${pic(f)}</button>`).join('')}</div>`;
const SHELL = { // the parts of each station's view that stay put
  prep: () => `<div class="strip"><div class="strip" id="strip" style="flex:1"></div>${MATE}</div><div class="work board" id="work" data-zone="board"><div class="hint" id="hint"></div><div id="dish"></div></div>${tools('pick', R.FOODS, f => A.icon(f))}`,
  grill: () => `<div class="strip"><div class="strip" id="strip" style="flex:1"></div>${MATE}</div><div class="work grill" id="work"><div class="hint" id="hint"></div>${[0, 1].map(i => `<button class="slot" id="slot${i}" data-act="slot" data-v="${i}" aria-label="Grill place ${i + 1}"></button>`).join('')}</div>`,
  sauce: () => `<div class="strip"><div class="strip" id="strip" style="flex:1"></div>${MATE}</div><div class="work sauce" id="work" data-zone="skewer"><div class="hint" id="hint"></div><div id="dish"></div></div>${tools('brush', R.SAUCES, s => em(SAUCE[s]))}`,
  serve: () => `<div class="line"><div class="hint" id="hint"></div></div><div class="folk" id="folk"></div><div class="plates" id="plates"></div><div class="strip tray"><div class="strip" id="strip" style="flex:1"></div>${MATE}</div>`,
};
function drawPanel() {
  const n = night, st = mine();
  if (shown !== (st || 'none')) {
    shown = st || 'none';
    for (const k of [...seen.keys()]) if (k.startsWith('p:')) seen.delete(k);
    $('view').innerHTML = st ? SHELL[st]() : `<div class="watch">${em('🤖')}<div>The bots run every station.<br>Tap one below to take over!</div></div>`;
    replay($('view'), 'in'); dropDrag();
  }
  if (st) {
    VIEW[st](n);
    const h = n.help[st], on = n.helping[st] > 0; setClass($('mate'), 'on', on);
    if (on) put($('mate'), 'p:mate', em('🤖') + (h ? A.icon(R.itemOf(n, h.item).food) : em('👍')));
    guide(n, st);
  } else setClass($('hand'), 'on', false);
  for (const t of $('tabs').children) {
    const k = t.dataset.tab; setClass(t, 'on', k === st);
    put(t.querySelector('.who'), 't' + k, k === st ? YOU : em('🤖'));
    put(t.querySelector('.pips'), 'c' + k, '<i></i>'.repeat(Math.min(5, R.load(n, k))));
  }
}
const hint = html => put($('hint'), 'p:hint', html);
const quiet = text => (night.phase === 'closing' ? 'Last orders! Hop to a busy station' : text);
// the line of skewers in front of you: the first is big and says so
const row = (list, draw, most = 4) => list.slice(0, most).map(draw).join('') + (list.length > most ? '<span class="more">…</span>' : '');
const emptyRow = text => `<div class="empty">${quiet(text)}</div>`;

const VIEW = {
  prep(n) {
    const b = n.prep.board, list = n.prep.todo.map(id => R.itemOf(n, id)); let now = b && R.itemOf(n, b.item);
    if (!now) now = list.shift();
    put($('strip'), 'p:strip', now ? `<div class="card next"><small>${b ? 'Chop' : 'Next'}</small>${A.icon(now.food)}</div>` + row(list, i => `<div class="card">${A.icon(i.food)}</div>`, 3) : emptyRow('All chopped! More orders soon…'));
    put($('dish'), 'p:dish', b ? A.food(now.food, { cuts: b.cuts }) : now ? A.food(now.food, { cuts: [], cls: 'ghost' }) : '');
    hint(b ? 'Chop on the dotted lines!' : now ? 'Pick ' + A.icon(now.food) : 'All chopped!');
  },
  grill(n) {
    const g = n.grill, wait = g.queue.map(id => R.itemOf(n, id)), free = g.slots.includes(null);
    put($('strip'), 'p:strip', wait.length ? row(wait, (i, k) => `<button class="card ${!k && free ? 'next' : ''}" data-act="drop" data-v="${i.id}" aria-label="Grill ${NAME[i.food]}">${!k && free ? '<small>Next</small>' : ''}${A.icon(i.food, { stick: true })}</button>`) : emptyRow('More skewers are on the way…'));
    let say = '';
    g.slots.forEach((s, i) => {
      const el = $('slot' + i), l = R.slotLook(s);
      if (!s) put(el, 'p:slot' + i, `<div class="coals"></div><div class="bars"></div>${wait.length ? `<div class="do">${A.icon(wait[0].food, { stick: true })} Drop</div>` : ''}`);
      else {
        const it = R.itemOf(n, s.item);
        put(el, 'p:slot' + i, `<div class="coals"></div><div class="bars"></div>${RAYS}${A.food(it.food, { marks: true })}<div class="puff"></div><div class="puff"></div><div class="heat"><i></i></div><div class="do">${s.side ? em('👉') + 'Take off' : em('🔄') + 'Flip!'}</div>`);
        const cook = Math.min(1, s.cook / R.TUNE.cook).toFixed(2);
        if (el.dataset.cook !== cook) { el.dataset.cook = cook; el.style.setProperty('--cook', cook); }
        el.style.setProperty('--marks', s.side); // the side you see has bars once it has been down on the grill
        if (l === 'glow' && !s.side) say = 'It shines! Flip it now!';
        else if (l !== 'cooking' && !say) say = s.side ? 'Done! Take it off' : 'Flip it over';
      }
      setClass(el, 'free', !s); setClass(el, 'glow', l === 'glow'); setClass(el, 'warm', l === 'warm');
    });
    hint(say || (wait.length && free ? 'Tap the next skewer' : free && !g.slots.some(Boolean) ? 'The grill is hot!' : 'Wait until it shines…'));
  },
  sauce(n) {
    const s = n.sauce, c = s.cur, now = c && R.itemOf(n, c.item), list = s.queue.map(id => R.itemOf(n, id));
    put($('strip'), 'p:strip', now ? `<div class="card next"><small>Make</small>${wish(now, { stick: true, marks: true })}</div>` + row(list, i => `<div class="card">${wish(i, { stick: true, marks: true })}</div>`, 2) : emptyRow('More skewers are on the way…'));
    put($('dish'), 'p:dish', now ? A.food(now.food, { painted: c.painted, marks: true }) : '');
    for (const b of document.querySelectorAll('.tool')) setClass(b, 'sel', b.dataset.v === s.brush);
    const right = now && s.brush === now.sauce;
    hint(!now ? 'Brush ready!' : !right ? 'Pick ' + em(SAUCE[now.sauce]) : c.side ? em('🔄') + 'Now the other side!' : 'Swipe across the skewer!');
  },
  serve(n) {
    const h = n.serve.hand, holdsItem = h && h.item, holdsPlate = h && h.plate, tray = n.serve.tray.map(id => R.itemOf(n, id)), four = [0, 1, 2, 3];
    put($('folk'), 'p:folk', four.map(i => n.customers.find(c => c.spot === i)).map(c => c ? `<button class="person ${holdsPlate ? 'want' : ''}" data-act="person" data-v="${c.ticket}" aria-label="Customer ${c.ticket}">${A.ticket(c.ticket)}<div class="pf em"><span class="hat">${HATS[c.hat % HATS.length]}</span>${FACE[R.smileOf(c)]}</div>${!h && R.canWave(c) ? em('👋', 'hi') : ''}</button>` : '<div class="person none"></div>').join(''));
    put($('plates'), 'p:plates', four.map(i => n.customers.find(c => c.plate === i)).map(c => {
      if (!c) return '<div class="plate none"></div>';
      const full = c.ready !== null, steamy = full && c.ready <= R.TUNE.steam;
      return `<button class="plate ${full ? 'ready' : ''} ${holdsPlate === c.ticket ? 'held' : ''}" data-act="plate" data-v="${c.ticket}" aria-label="Plate ${c.ticket}">${A.ticket(c.ticket)}${R.ticketItems(n, c.ticket).map(i => `<div class="bit ${i.at === 'plate' ? 'got' : 'miss'}">${A.icon(i.food, i.at === 'plate' ? { stick: true, marks: true, sauce: i.sauce } : { stick: true })}${em(SAUCE[i.sauce])}</div>`).join('')}${full ? em('🛎️', 'bell') : ''}${steamy ? '<i class="puff"></i><i class="puff"></i>' : ''}</button>`;
    }).join(''));
    put($('strip'), 'p:strip', tray.length ? row(tray, (i, k) => `<button class="card ${!k && !h ? 'next' : ''} ${holdsItem === i.id ? 'next held' : ''}" data-act="take" data-v="${i.id}" aria-label="${NAME[i.food]} with ${NAME[i.sauce]}">${wish(i, { stick: true, marks: true, sauce: i.sauce })}</button>`, 3) : emptyRow(n.customers.length ? 'More skewers are on the way…' : 'Waiting for the next customer…'));
    hint(holdsPlate ? 'Now tap customer ' + A.ticket(holdsPlate) : holdsItem ? 'Tap the plate that wants it' : n.customers.some(c => c.ready !== null) ? 'Tap the full plate ' + em('🛎️') : tray.length ? 'Tap the skewer' : n.customers.some(R.canWave) ? 'Wave hello! ' + em('👋') : 'Plates are filling up…');
  },
};

/* ---------- The guiding hand: shows the first go at each station, and points again when nobody has moved for a while ---------- */
function guideSpot(n, st) { // [element, fx, fy, sweep] of the next thing to touch
  const q = s => document.querySelector(s), tool = v => [q(`.tool[data-v="${v}"]`), 0.5, 0.6];
  if (st === 'prep') {
    const b = n.prep.board, id = b ? null : n.prep.todo[0];
    if (b) return [$('dish').firstElementChild, A.CUT_X(b.cuts.indexOf(false)) / 240, 0.6];
    return id ? tool(R.itemOf(n, id).food) : null;
  }
  if (st === 'grill') {
    const i = n.grill.slots.findIndex(s => s && s.cook >= R.TUNE.cook);
    if (i >= 0) return [$('slot' + i), 0.8, 0.5]; // beside the word, not on it
    return n.grill.queue.length && n.grill.slots.includes(null) ? [q('#strip .card'), 0.6, 0.6] : null;
  }
  if (st === 'sauce') {
    const c = n.sauce.cur; if (!c) return null;
    const want = R.itemOf(n, c.item).sauce;
    return n.sauce.brush !== want ? tool(want) : [$('dish').firstElementChild, 0.5, 0.75, true];
  }
  const h = n.serve.hand;
  if (h && h.plate) return [q(`.person[data-v="${h.plate}"]`), 0.5, 0.6];
  if (h) { const it = R.itemOf(n, h.item), c = n.customers.find(c => R.wants(n, c.ticket, it)); return c ? [q(`.plate[data-v="${c.ticket}"]`), 0.5, 0.6] : null; }
  const c = n.customers.find(c => c.ready !== null);
  return c ? [q(`.plate[data-v="${c.ticket}"]`), 0.5, 0.6] : n.serve.tray.length ? [q('#strip .card'), 0.5, 0.6] : null;
}
function guide(n, st) {
  const hand = $('hand'), on = !drag && (!taught.has(st) || n.still[st] > 3) && guideSpot(n, st);
  setClass(hand, 'on', on && on[0]);
  if (!on || !on[0]) return;
  const p = $('panel').getBoundingClientRect(), r = on[0].getBoundingClientRect();
  const go = on[3] ? 0.14 + 0.72 * (0.5 - 0.5 * Math.cos(performance.now() / 1000 * 2.4)) : on[1]; // sweeping there and back
  hand.style.transform = at(r.left - p.left + r.width * go, r.top - p.top + r.height * on[2]);
}
function learned(st) { if (!taught.has(st)) { taught.add(st); keep.set('taught', [...taught].join()); } }

function pop(text) { // a big friendly word over the station
  const p = document.createElement('div'); p.className = 'popt'; p.textContent = text; $('pops').replaceChildren(p);
  p.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-52%) scale(1.15)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-55%)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-75%)', opacity: 0 }], 950).onfinish = () => p.remove();
}
function toolAt(cls, pic, x, y, frames, ms) { // a knife or brush that shows for a moment where it was used
  const w = $('work'); if (!w) return;
  const d = document.createElement('div'); d.className = cls + ' em'; d.textContent = pic; w.append(d);
  d.animate(frames.map(f => ({ transform: at(x, y, f[0]), opacity: f[1] })), ms).onfinish = () => d.remove();
}

/* ---------- What happened: events from the rules become sights and sounds ---------- */
function sayOn(ticket, pic) {
  const el = people.get(ticket); if (!el) return;
  const s = document.createElement('div'); s.className = 'say em'; s.textContent = pic; el.lastChild.append(s); setTimeout(() => s.remove(), 1300);
}
const shake = sel => replay(document.querySelector(sel), 'no');
function react(ev) {
  const you = ev.who === 'you', st = mine();
  switch (ev.e) {
    case 'arrive': sound.hello(); break;
    case 'pick': if (you) sound.pick(); break;
    case 'wrongFood': if (you) { sound.no(); shake(`.tool[data-v="${ev.food}"]`); shake('#strip .next'); } break;
    case 'chop': replay($('tKnife'), 'go'); if (you) { sound.chop(ev.neat); if (ev.neat) pop('Neat!'); } break;
    case 'perfect': if (ev.st === st) { sound.perfect(); pop('✨ Perfect!'); } break;
    case 'pass': if (you) learned(ev.st); break;
    case 'drop': if (you) sound.sizzle(); break;
    case 'glow': if (st === 'grill') sound.ding(); break;
    case 'early': if (you) { sound.no(); shake(`#slot${ev.slot} .food`); pop('Not yet…'); } break;
    case 'flip': if (st === 'grill') { sound.sizzle(); const f = document.querySelector(`#slot${ev.slot} .food`); if (f) f.animate([{ transform: 'translateY(0) scaleY(1)' }, { transform: 'translateY(-60%) scaleY(-.2)' }, { transform: 'translateY(0) scaleY(1)' }], 330); if (ev.perfect) { sound.perfect(); pop('✨ Perfect flip!'); } } break;
    case 'off': if (you) sound.pick(); break;
    case 'brush': if (you) sound.pick(); break;
    case 'noBrush': if (you) { sound.no(); document.querySelectorAll('.tool').forEach(b => replay(b, 'no')); } break;
    case 'dab': if (you) sound.dab(ev.piece); break;
    case 'roll': if (st === 'sauce') { const f = $('dish').firstElementChild; if (f) f.animate([{ transform: 'scaleY(1)' }, { transform: 'translateY(-25%) scaleY(.1)' }, { transform: 'scaleY(1)' }], 260); if (you) sound.sizzle(); } break;
    case 'wipe': if (you) { sound.no(); pop('Wipe it! 🧽'); } break;
    case 'pass-in': case 'plate': if (st === 'serve') sound.ding(); break;
    case 'take': case 'hold': case 'place': if (st === 'serve') sound.pick(); break;
    case 'noFit': if (you) { sound.no(); shake(`.plate[data-v="${ev.ticket}"]`); pop('Not on this plate'); } break;
    case 'notFull': if (st === 'serve') { sound.no(); shake(`.plate[data-v="${ev.ticket}"]`); pop(night.serve.tray.length ? 'Take a skewer first' : 'Not full yet…'); } break;
    case 'shrug': sayOn(ev.ticket, '🤷'); if (you) { sound.no(); shake(`.person[data-v="${ev.ticket}"]`); pop('🤷 Not mine!'); } break;
    case 'wave': sayOn(ev.ticket, '👋'); sound.hello(); break;
    case 'serve': flyCoins(ev.spot, ev.tip); if (you) learned('serve'); break;
    case 'rush': sound.rush(); banner('🏮 Lantern rush! Double tips'); break;
    case 'closing': banner('🌙 Last orders!'); break;
    case 'over': showCard(); break;
  }
}

/* ---------- Touch, mouse and keys ---------- */
let drag = null, strokeNo = 1;
const playing = () => night && !paused && screenName === 'play' && night.phase !== 'over';
function press(act, v) {
  if (!playing()) return;
  const h = night.serve.hand;
  if (act === 'pick') { if (night.prep.board) sound.no(); else R.pick(night, v); }
  else if (act === 'drop') { if (!R.drop(night, +v)) { sound.no(); pop('The grill is full'); } }
  else if (act === 'slot') R.tapSlot(night, +v);
  else if (act === 'brush') R.brush(night, v);
  else if (act === 'take') { if (h && h.item === +v) R.hold(night, null); else R.take(night, +v); }
  else if (act === 'plate') { if (h && h.item) R.place(night, +v); else R.hold(night, h && h.plate === +v ? null : +v); }
  else if (act === 'person') { if (h && h.plate) R.serve(night, +v); else if (!R.wave(night, +v) && h) { sound.no(); shake('#plates'); } }
}
// where a finger is on the food drawing: x in drawing units, inside = over the food's height
function onFood(e) {
  const f = $('dish') && $('dish').firstElementChild; if (!f) return null;
  const r = f.getBoundingClientRect(), k = r.width / 240;
  return { x: (e.clientX - r.left) / k, inside: e.clientY > r.top - 8 * k && e.clientY < r.bottom + 8 * k };
}
function chopAt(e, x) {
  const b = night.prep.board; if (!b) return;
  let best = -1; b.cuts.forEach((c, i) => { if (!c && (best < 0 || Math.abs(x - A.CUT_X(i)) < Math.abs(x - A.CUT_X(best)))) best = i; });
  const w = $('work').getBoundingClientRect();
  toolAt('blade', '🔪', e.clientX - w.left, e.clientY - w.top, [['translate(-30%,-95%) rotate(18deg)', 1], ['translate(-30%,-55%) rotate(-8deg)', 1], ['translate(-30%,-70%)', 0]], 230);
  R.chop(night, best, Math.abs(x - A.CUT_X(best)) < 14);
}
function paintTo(e) { // paint every piece the finger passed since the last time
  const p = onFood(e), s = night.sauce; if (!p || !s.cur) return;
  if (drag.turn) { // the skewer has just rolled over: the finger has to come back before it paints again
    if ((p.x - drag.x) * drag.turn > 0) drag.x = p.x; // still going on outwards
    if (Math.abs(p.x - drag.x) < 7) return;
    drag.turn = 0;
  }
  const from = drag.x ?? p.x, lo = Math.min(from, p.x), hi = Math.max(from, p.x), item = s.cur.item, side = s.cur.side, w = $('work').getBoundingClientRect();
  for (let k = 0; k < 4; k++) {
    const i = p.x >= from ? k : 3 - k;
    if (hi < A.PX(i) - 2 || lo > A.PX(i) + 42) continue;
    if (R.dab(night, i, drag.id)) toolAt('brushy', '🖌️', e.clientX - w.left, e.clientY - w.top, [['translate(-10%,-90%) rotate(-12deg)', 1], ['translate(-10%,-90%) rotate(12deg)', 0]], 260);
    if (!s.cur || s.cur.item !== item || !s.brush || s.cur.painted.every(x => !x)) { // finished, rolled over, wiped, or no brush yet
      if (s.cur && s.cur.item === item && s.cur.side !== side && drag.x !== undefined) { drag.turn = p.x >= from ? 1 : -1; drag.x = p.x; } else drag = null;
      return;
    }
  }
  drag.x = p.x;
}
function dropDrag() { drag = null; $('ghost').hidden = true; }
function carry(e) { // what is held follows the finger once it really moves
  if (!drag.moved && Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0) < 12) return;
  const g = $('ghost'), p = $('panel').getBoundingClientRect(), h = night.serve.hand;
  if (!drag.moved) { drag.moved = true; g.innerHTML = h && h.item ? A.icon(R.itemOf(night, h.item).food, { stick: true, marks: true, sauce: R.itemOf(night, h.item).sauce }) : em('🍽️'); g.hidden = false; }
  g.style.transform = at(e.clientX - p.left, e.clientY - p.top, 'translate(-50%,-75%)');
}
$('panel').addEventListener('pointerdown', e => {
  if (!playing() || (e.pointerType === 'mouse' && e.button !== 0) || (drag && drag.pid !== e.pointerId)) return;
  const b = e.target.closest('[data-act]');
  if (b) {
    press(b.dataset.act, b.dataset.v);
    const h = night.serve.hand; // a skewer can be dragged to its plate, a full plate to its customer
    if (h && ((b.dataset.act === 'take' && h.item === +b.dataset.v) || (b.dataset.act === 'plate' && h.plate === +b.dataset.v))) drag = { kind: 'carry', x0: e.clientX, y0: e.clientY, pid: e.pointerId };
    flush(); return;
  }
  const z = e.target.closest('[data-zone]'); if (!z) return;
  e.preventDefault();
  const p = onFood(e);
  if (z.dataset.zone === 'board' && night.prep.board && p) {
    drag = { kind: 'chop', pid: e.pointerId, inside: p.inside, cut: false };
    if (p.inside) { drag.cut = true; chopAt(e, p.x); }
  } else if (z.dataset.zone === 'skewer' && night.sauce.cur) { drag = { kind: 'paint', pid: e.pointerId, id: strokeNo++, x: undefined }; paintTo(e); }
  else if (z.dataset.zone === 'board' && night.prep.todo.length) { sound.no(); document.querySelectorAll('.tool').forEach(t => replay(t, 'no')); } // nothing on the board yet: the food is down here
  flush();
});
window.addEventListener('pointermove', e => {
  if (!drag || !playing() || e.pointerId !== drag.pid) return;
  if (drag.kind === 'paint') paintTo(e);
  else if (drag.kind === 'chop') { // every time the finger crosses the food it cuts once
    const p = onFood(e); if (!p || !night.prep.board) return;
    if (p.inside && !drag.inside) { drag.cut = true; chopAt(e, p.x); }
    drag.inside = p.inside;
  } else if (night.serve.hand) carry(e);
  flush();
});
function lift(e) {
  if (!drag || e.pointerId !== drag.pid) return;
  const d = drag; dropDrag();
  if (!playing()) return;
  if (d.kind === 'chop' && !d.cut && e.type === 'pointerup') { const p = onFood(e); if (p) chopAt(e, p.x); } // a tap beside the food still counts
  if (d.kind === 'carry' && d.moved && e.type === 'pointerup' && night.serve.hand) {
    const sel = night.serve.hand.item ? '.plate[data-act]' : '.person[data-act]', over = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest(sel)).find(Boolean);
    if (over && +over.dataset.v !== undefined) press(over.dataset.act, over.dataset.v); else R.hold(night, null);
  }
  flush();
}
window.addEventListener('pointerup', e => { sound.wake(); lift(e); });
window.addEventListener('pointercancel', lift);
// keyboard "clicks" on buttons (detail 0); touches and the mouse were handled on pointerdown
$('panel').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && e.detail === 0) { press(b.dataset.act, b.dataset.v); flush(); } });
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) goTo(b.dataset.tab); });
function goTo(st) {
  if (!playing() || night.crew[st] === 'you') return;
  R.swapTo(night, st); choice = st; sound.pick(); flush();
}
document.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'm') return toggleMute();
  if (k === '?' || k === 'h') return paused ? closeHelp() : openHelp();
  if (k === 'escape') return paused ? closeHelp() : openHelp();
  if (!playing()) return;
  if (k >= '1' && k <= '4') return goTo(ST[k - 1]);
  const st = mine(), i = 'qwer'.indexOf(k), n = night;
  if (i >= 0 && i < 3 && st === 'prep') press('pick', R.FOODS[i]);
  if (i >= 0 && i < 3 && st === 'sauce') press('brush', R.SAUCES[i]);
  if (i >= 0 && i < 2 && st === 'grill') press('slot', i);
  if (i >= 0 && st === 'serve') { // Q W E R = the four plates, or the four customers while a plate is held
    const h = n.serve.hand, c = n.customers.find(c => (h && h.plate ? c.spot : c.plate) === i);
    if (c) press(h && h.plate ? 'person' : 'plate', c.ticket);
  }
  if (k === ' ' && (document.activeElement === document.body || !document.activeElement)) { // space = the station's main move
    e.preventDefault();
    if (st === 'prep' && n.prep.board) R.chop(n, n.prep.board.cuts.indexOf(false), false);
    if (st === 'sauce' && n.sauce.cur) R.dab(n, n.sauce.cur.painted.findIndex(x => x !== n.sauce.brush), strokeNo++);
    if (st === 'serve' && !n.serve.hand && n.serve.tray.length) press('take', n.serve.tray[0]);
  }
  flush();
});

/* ---------- Start screen, how-to and result ---------- */
const LOGO = (() => { // letters on a skewer; two paper tones only, so no letter colour looks like a food or a sauce
  const c = [['#fff0d2', '#2b1a14'], ['#dcbf92', '#2b1a14']];
  const word = (w, off) => {
    const W = w.length * 62 + 70;
    return `<svg viewBox="0 0 ${W} 82" role="img" aria-label="${w}"><path d="M6 41H${W - 6}" stroke="#2b1a14" stroke-width="13" stroke-linecap="round"/><path d="M6 40H${W - 6}" stroke="#f0cf98" stroke-width="8" stroke-linecap="round"/>`
      + [...w].map((l, i) => { const [f, s] = c[(i + off) % 2]; return `<g transform="translate(${46 + i * 62} ${10 + (i % 2) * 3}) rotate(${i % 2 ? 3 : -3} 29 29)"><rect width="58" height="60" rx="17" fill="${f}" stroke="${s}" stroke-width="4"/><path d="M17 47L25 32M32 50L42 33" stroke="${s}" stroke-width="4" stroke-linecap="round" opacity=".14"/><text x="29" y="46" text-anchor="middle" font-size="44" font-weight="900" fill="${s}">${l}</text></g>`; }).join('') + '</svg>';
  };
  return word('SKEWER', 0) + word('CREW', 1);
})();
const step = (when, name, pic, text) => `<div class="step"><div class="pic">${pic}</div><b><i>${when}:</i> ${name}</b><span class="t">${text}</span></div>`;
const STEPS = `<div class="steps">${step('First', 'chop', A.icon('corn') + em('🔪'), 'Pick the food, cut on the lines')}${step('Then', 'grill', em('🔥') + A.icon('chicken', { stick: true, marks: true }) + em('🔄'), 'Flip it when it shines')}${step('Next', 'sauce', em('🍯') + em('🌶️') + em('🧂'), 'Brush one side, then the other')}${step('Last', 'serve', A.icon('mushroom', { stick: true, marks: true, sauce: 'sweet' }) + em('🍽️') + em('😄'), 'Fill the plate, hand it over')}</div>`;
const ALL_GAMES = SOLO ? '' : '<a class="allg" href="../games/">◀ All games</a>'; // back to the game picker

function drawHome(help) {
  const best = Math.min(3, +keep.get('best') || 0);
  $('home').innerHTML = `<div class="home"><div><div class="logo">${LOGO}</div><div class="tag">One night, one stall, one crew.</div><div class="best">${best ? 'Best night ' + em('⭐'.repeat(best)) : ''}</div></div>
    <div class="right">${STEPS}${help ? '<div class="sub">Nothing burns and nobody leaves. The moon shows the time. Swap station whenever you like, and if things pile up a robot lends a hand.</div>' : `
    <div class="choose">Pick your station. Bots run the rest.<div class="pick">${ST.map(k => `<button data-seat="${k}" class="${k === choice ? 'on' : ''}" aria-pressed="${k === choice}">${em(STATION[k].icon)}${STATION[k].name}${YOU}</button>`).join('')}</div></div>`}
    <div class="pair">${ALL_GAMES}<button class="big" id="go">${help ? 'Keep cooking' : 'Open the stall'}</button></div></div></div>`;
  $('home').hidden = false;
}
$('home').addEventListener('click', e => {
  const s = e.target.closest('[data-seat]');
  if (s) {
    choice = s.dataset.seat; sound.wake(); sound.pick();
    for (const b of $('home').querySelectorAll('[data-seat]')) { b.classList.toggle('on', b === s); b.setAttribute('aria-pressed', b === s); }
  } else if (e.target.closest('#go')) { sound.wake(); if (paused) closeHelp(); else openNight(choice); }
});
function openHelp() { if (screenName !== 'play' || paused) return; paused = true; dropDrag(); drawHome(true); }
function closeHelp() { if (!paused) return; paused = false; $('home').hidden = true; }
function toggleMute() { muted = !muted; keep.set('mute', muted ? '1' : '0'); drawMute(); if (!muted) { sound.wake(); sound.pick(); } }
function drawMute() { $('mute').textContent = muted ? '🔇' : '🔊'; $('mute').setAttribute('aria-pressed', muted); }
$('mute').addEventListener('click', toggleMute);
$('help').addEventListener('click', () => { sound.wake(); openHelp(); });

let countTimer = 0;
function showCard() {
  const n = night, stars = R.starsOf(n), goals = R.starGoals(n), full = n.len >= R.TUNE.night, played = ST.some(k => n.stats[k].you);
  screenName = 'card';
  if (full && played && stars > (+keep.get('best') || 0)) keep.set('best', stars); // a short test night never counts as the best
  const title = ['', 'A cosy night at the stall!', 'What a tasty night!', 'The best stall in the market!'][stars];
  $('card').innerHTML = `<div class="cardbox" role="dialog" aria-label="Night over"><h2>${title}</h2><div class="stars">${[1, 2, 3].map(i => `<div class="${i > stars ? 'off' : ''}">${em('⭐')}<small>${i === 1 ? 'open!' : goals[i - 1] + ' tips'}</small></div>`).join('')}</div>
    <div class="total">${em('🪙')}<span id="total">0</span> tips</div><div class="sub">${em('😋')} ${n.served} happy customers${full ? '' : ' in a short night'}</div>
    <div class="rows">${ST.map(k => { const s = n.stats[k]; return `<div class="row ${s.you ? 'me' : ''}">${em(STATION[k].icon)}<span>${STATION[k].did(s.you + s.bot)}</span><span class="cnt">${s.you ? YOU + s.you : em('🤖')}</span><i>${s.perfect ? '✨ ' + s.perfect : ''}</i></div>`; }).join('')}</div>
    ${played ? '<div class="sub">✨ = perfect ones</div>' : ''}<div class="pair">${ALL_GAMES}<button class="big" id="again">Play another night</button></div></div>`;
  $('card').hidden = false;
  choice = mine() || choice;
  // count the tips up, then pop the stars one by one
  const t0 = performance.now(); let popped = 0, last = 0;
  clearInterval(countTimer);
  countTimer = setInterval(() => {
    const now = performance.now(), p = Math.min(1, (now - t0) / 1300), el = $('total');
    if (!el) return clearInterval(countTimer);
    el.textContent = Math.round(n.tips * p);
    if (p === 1 && popped < stars && now - last > 350) { last = now; $('card').querySelectorAll('.stars div')[popped].classList.add('on'); sound.star(popped++); }
    if (p === 1 && popped >= stars) clearInterval(countTimer);
  }, 60);
}
$('card').addEventListener('click', e => { if (e.target.closest('#again')) { sound.wake(); openNight(choice); } });

/* ---------- Running the night ---------- */
function openNight(station, saved) {
  clearInterval(countTimer);
  people.clear(); tokens.clear(); seen.clear(); shown = null; dropDrag();
  document.querySelectorAll('.cust,.tok,.coin,.plus').forEach(e => e.remove());
  night = saved || R.newNight({ len: NIGHT_LENGTH, station, seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
  jarShown = night.tips; paused = false; screenName = 'play';
  $('home').hidden = true; $('card').hidden = true; $('banner').classList.remove('on');
  measure(); draw();
}
function flush() { // show what just happened without waiting for the next frame: first the new picture, then the reactions on top
  if (!night) return;
  const list = night.events.splice(0);
  draw(); list.forEach(react);
}
function draw() { if (night && screenName !== 'home') { drawTv(); if (night.phase !== 'over') drawPanel(); } }
let last = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  if (night && !paused && screenName === 'play') { R.tick(night, dt); flush(); }
  requestAnimationFrame(frame);
}
let sizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(sizeTimer); sizeTimer = setTimeout(() => { if (night) { measure(); draw(); } }, 60); });

// A read-only window for the tests, plus the pure rules so a night can be simulated.
window.__skewer = Object.freeze({
  get snapshot() { return night ? { time: night.t, length: night.len, tips: night.tips, served: night.served, stars: R.starsOf(night), phase: night.phase, station: mine(), paused, screen: screenName } : { time: 0, length: NIGHT_LENGTH, tips: 0, served: 0, stars: 0, phase: 'home', station: null, paused, screen: screenName }; },
  get night() { return night ? JSON.parse(JSON.stringify(night)) : null; }, rules: R,
});

/* ---------- Boot. In the single-file copy a night in progress survives a new version of the page ---------- */
const state = () => ({ game: 'skewer-crew', night: night && screenName === 'play' ? JSON.parse(JSON.stringify(night)) : null, choice });
function start(data) {
  buildScene(); drawMute();
  const d = data && typeof data === 'object' ? data : {};
  if (ST.includes(d.choice)) choice = d.choice;
  const saved = d.game === 'skewer-crew' ? R.revive(d.night) : null;
  if (saved) { openNight(null, saved); openHelp(); }     // come back paused, so nobody is caught out
  else if (flags.bots) openNight(null);
  else { night = null; screenName = 'home'; drawHome(false); }
  requestAnimationFrame(t => { last = t; frame(t); });
}
try { window.claude?.hot?.snapshot(state); } catch (_) { /* only there when hosted */ }
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
})();
