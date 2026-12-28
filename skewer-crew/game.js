// Skewer Crew: the page. It draws the night from rules.js and turns touches, mouse and keys into the rules' small actions.
// The rules never call into this file; it reads the night and the events the rules left behind.
//
// #fast plays a 40 second night, #bots lets the bots run every station, #late writes down slow pictures (for testing; #bots,late does both). Saves are under sc- keys.
(function () {
'use strict';
const R = window.SCRules, A = window.SCArt, $ = id => document.getElementById(id);
// controller.html runs this same file as a phone: the night there is a copy of one station (R.view) that the TV sends, and every press goes to the TV too.
const PHONE = window.SC_PHONE || null; // { send(text), me } on a phone page
const SOLO = !!window.SC_SOLO; // a single-file copy has no game room to go back to
const NAME = { chicken: 'Chicken', corn: 'Corn', mushroom: 'Mushroom', sweet: 'Honey', spicy: 'Chilli', plain: 'Salt' };
const STATION = {
  prep: { icon: 'knife', name: 'Chop', did: n => n + ' chopped' }, grill: { icon: 'flame', name: 'Grill', did: n => n + ' grilled' },
  sauce: { icon: 'brush', name: 'Sauce', did: n => n + ' brushed' }, serve: { icon: 'cloche', name: 'Serve', did: n => n + ' served' },
};
const ST = R.STATIONS, YOU = '<span class="you-tag">YOU</span>';
const em = (name, cls = '') => A.pic(name, 'em ' + cls);
const who = c => A.FOLK[c.hat % A.FOLK.length];

const hash = location.hash.slice(1).split(','), flags = { fast: hash.includes('fast'), bots: hash.includes('bots'), late: hash.includes('late') };
const TONIGHT = { // what each kind of night in rules.js is called, its picture and what it changes
  corn: ['Corn night', 'corn', 'Corn tips 2 more'], sweet: ['Honey night', 'sweet', 'Honey tips 2 more'], big: ['Big tables', 'plate', 'More orders of three'], chicken: ['Chicken night', 'chicken', 'Chicken tips 2 more'],
  spicy: ['Chilli night', 'spicy', 'Chilli tips 2 more'], rush: ['Long rush', 'coin', 'Double tips start sooner'], mushroom: ['Mushroom night', 'mushroom', 'Mushrooms tip 2 more'], plain: ['Salt night', 'plain', 'Salt tips 2 more'],
};
const NIGHT_LENGTH = flags.fast ? 40 : R.TUNE.night;
let night = null, paused = false, choice = 'prep', screenName = 'home'; // screenName: home | play | card
let here = null;     // the station of whoever plays on this screen itself; the others may be played on phones
let party = null;    // the phones (party.js), only on the screen they join
let picked = false;  // somebody chose a station on this screen's start card, so it plays along beside the phones

// --- small things kept between visits (may be unavailable) ---
const keep = { get(k) { try { return localStorage.getItem((PHONE ? 'sc-c-' : 'sc-') + k); } catch (_) { return null; } }, set(k, v) { try { localStorage.setItem((PHONE ? 'sc-c-' : 'sc-') + k, v); } catch (_) { /* not available here */ } } };
let muted = !!PHONE || keep.get('mute') === '1'; // (phones only buzz: the sound comes from the screen everybody looks at)
const BUZZ = { pick: 8, chop: 10, brush: 8, dab: 6, drop: 10, flip: 14, off: 14, take: 8, place: 14, serve: 25, middle: 35, perfect: [15, 40, 30], cheer: [30, 60, 30, 60, 60], rush: [40, 60, 40], burnt: [60, 50, 60] }, SLIP = ['wrongFood', 'early', 'noBrush', 'wipe', 'noFit', 'notFull', 'shrug'];
const buzz = what => { const p = BUZZ[what] || (SLIP.includes(what) && [20, 40, 20]); if (p && navigator.vibrate && !document.hidden && navigator.userActivation?.hasBeenActive !== false) try { navigator.vibrate(p); } catch (_) { /* not every device can */ } };
/** Everything a person does goes through here. On a phone the TV hears about it, and the phone's copy shows it at once. */
let sent = 0, sentAt = -9999;
const move = (name, ...args) => { if (PHONE) { sentAt = performance.now(); PHONE.send(`D ${++sent} ${name} ${args.map(a => a === null ? '-' : a === true ? 1 : a === false ? 0 : a).join(' ')}`); } return R[name](night, ...(name === 'tapSlot' ? args.slice(0, 1) : args)); };
const taught = new Set((keep.get('taught') || '').split(',').filter(s => ST.includes(s))); // stations where the guiding hand is done

/* ---------- Sound: recordings from sounds/, started from a tap. Until one has loaded, or if it is missing, a blip made in code stands in ---------- */
const sound = (() => {
  const NAMES = ['pick', 'chop', 'no', 'sizzle', 'flip', 'ding', 'burnt', 'toss', 'dab', 'perfect', 'coin', 'hello', 'rush', 'star', 'grill', 'music']; // the music is big, so it comes last
  const LOOP = { grill: [0.1, 4.6], music: [0.1, 83.5775] }; // seconds, printed by tools/skewer-sounds/build.py: change them together with the files
  const MUSIC = 0.22, FOOD = { raw: [0.45, 3500, 0.95], right: [0.35, 9000, 1.08], smoke: [0.8, 1400, 0.8] }; // under-sizzle: how loud, how bright, how fast
  const files = {}, missing = [];
  let ctx = null, out = null, song = null, songAt = 0, songVol = 0, fry = null, fryLook = null, blipAt = 0;
  const ready = () => !muted && ctx && ctx.state === 'running';
  function wake() {
    if (muted) return;
    try {
      if (!ctx) {
        const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C();
        const cap = ctx.createDynamicsCompressor(); cap.threshold.value = -10; cap.ratio.value = 12; cap.attack.value = 0.003; cap.release.value = 0.15; // keeps a busy moment from getting loud
        out = ctx.createGain(); out.connect(cap).connect(ctx.destination); load();
      }
      if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
    } catch (_) { ctx = null; }
  }
  async function load() {
    for (const n of NAMES) {
      try {
        const inside = window.SC_SOUNDS && window.SC_SOUNDS[n]; let data; // the single-file copy carries its sounds with it
        if (inside) data = Uint8Array.from(atob(inside), c => c.charCodeAt(0)).buffer;
        else { const r = await fetch(`sounds/${n}.mp3`); if (!r.ok) throw 0; data = await r.arrayBuffer(); }
        files[n] = await ctx.decodeAudioData(data);
      } catch (_) { missing.push(n); }
    }
  }
  function tone(freq, len, o = {}) {
    if (!ready()) return;
    try {
      const t = ctx.currentTime + (o.at || 0), osc = ctx.createOscillator(), g = ctx.createGain();
      osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(freq, t);
      if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(o.vol || 0.12, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      osc.connect(g).connect(out); osc.start(t); osc.stop(t + len + 0.02);
    } catch (_) { /* sound is optional */ }
  }
  function hiss(len, freq, vol = 0.07) {
    if (!ready()) return;
    try {
      const buf = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.buffer = buf; s.connect(f).connect(g).connect(out); s.start();
    } catch (_) { /* sound is optional */ }
  }
  function play(name, vol, rate, blip) {
    if (!ready()) return;
    if (!files[name]) return blip();
    try {
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = files[name]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g).connect(out); s.start();
    } catch (_) { /* sound is optional */ }
  }
  const slide = (param, v, sec) => { const t = ctx.currentTime; param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param.linearRampToValueAtTime(v, t + sec); };
  function loop(name, from, through) { // a recording that goes round and round, silent until its volume slides up
    const s = ctx.createBufferSource(), g = ctx.createGain(), [a, b] = LOOP[name];
    s.buffer = files[name]; s.loop = true; s.loopStart = a; s.loopEnd = b; g.gain.value = 0;
    (through ? s.connect(through) : s).connect(g).connect(out); s.start(0, a + from);
    return { s, g, a, len: b - a, began: ctx.currentTime - from };
  }
  function music(want) { // 1 while the stall is open, 0.5 on the result card, 0 pauses it; it goes on from where it was
    if (!ctx || muted) want = 0;
    if (want === songVol || (want && (!ready() || !files.music))) return;
    try {
      const fresh = !song;
      if (fresh) song = loop('music', songAt);
      slide(song.g.gain, MUSIC * want, want ? (fresh ? 1.5 : 0.6) : 0.3);
      if (!want) { songAt = (ctx.currentTime - song.began) % song.len; song.s.stop(ctx.currentTime + 0.35); song = null; }
      songVol = want;
    } catch (_) { song = null; songVol = want; }
  }
  function grill(look) { // the quiet sizzle under the cooking: higher when it is just right, low and rough when it smokes; null = nothing cooking here
    if (!ready()) look = null;
    if (look && !files.grill) { const now = performance.now(); if (now - blipAt > 480) { blipAt = now; hiss(0.6, { raw: 2600, right: 4800, smoke: 1500 }[look], 0.022); } return; }
    if (look === fryLook) return;
    try {
      if (!look) { slide(fry.g.gain, 0, 0.3); fry.s.stop(ctx.currentTime + 0.35); fry = null; }
      else {
        const [vol, bright, rate] = FOOD[look];
        if (!fry) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = bright; fry = loop('grill', 0, f); fry.f = f; fry.s.playbackRate.value = rate; }
        slide(fry.g.gain, vol, 0.3); slide(fry.f.frequency, bright, 0.3); slide(fry.s.playbackRate, rate, 0.3);
      }
    } catch (_) { fry = null; }
    fryLook = look;
  }
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend().catch(() => {}); else if (!muted) ctx.resume().catch(() => {}); }); // hidden = everything stands still, and picks up again after
  return {
    wake, music, grill,
    mute() { if (!ctx) return; slide(out.gain, muted ? 0 : 1, 0.05); if (muted) { music(0); grill(null); } },
    pick: () => play('pick', 0.5, 1, () => tone(420, 0.09, { type: 'triangle' })),
    chop: neat => play('chop', neat ? 0.7 : 0.55, neat ? 1.1 : 0.95, () => { tone(neat ? 300 : 210, 0.07, { type: 'triangle', to: 90, vol: 0.25 }); hiss(0.05, 1800, 0.12); }),
    no: () => play('no', 0.5, 1, () => { tone(240, 0.12, { type: 'triangle' }); tone(200, 0.14, { type: 'triangle', at: 0.1 }); }),
    sizzle: () => play('sizzle', 0.5, 1, () => hiss(0.55, 4200, 0.1)),
    flip: () => play('flip', 0.55, 1, () => hiss(0.55, 4200, 0.1)),
    ding: () => play('ding', 0.45, 1, () => tone(1175, 0.35, { vol: 0.09 })),
    burnt: () => play('burnt', 0.6, 1, () => { hiss(0.5, 420, 0.09); tone(150, 0.35, { to: 95, vol: 0.09 }); }),
    toss: () => play('toss', 0.55, 1, () => { tone(190, 0.12, { to: 120, vol: 0.12, type: 'triangle' }); hiss(0.08, 700, 0.06); }),
    dab: i => play('dab', 0.55, 0.92 + i * 0.08, () => { hiss(0.09, 900, 0.09); tone(330 + i * 70, 0.08, { vol: 0.06 }); }),
    perfect: () => play('perfect', 0.5, 1, () => [784, 988, 1319].forEach((f, i) => tone(f, 0.22, { at: i * 0.07, vol: 0.09 }))),
    coin: () => play('coin', 0.5, 1, () => { tone(988, 0.08, { vol: 0.07, type: 'square' }); tone(1319, 0.25, { at: 0.07, vol: 0.06, type: 'square' }); }),
    hello: () => play('hello', 0.4, 1, () => { tone(523, 0.1, { vol: 0.05 }); tone(659, 0.14, { at: 0.09, vol: 0.05 }); }),
    rush: () => play('rush', 0.6, 1, () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, { at: i * 0.13, vol: 0.09, type: 'triangle' }))),
    star: i => play('star', 0.55, 0.8 * Math.pow(1.26, i), () => tone(659 * Math.pow(1.26, i), 0.45, { vol: 0.12, type: 'triangle' })),
    state: () => ({ audio: ctx ? ctx.state : 'none', muted, volume: out ? out.gain.value : 0, all: NAMES.length, loaded: Object.fromEntries(Object.entries(files).map(([n, b]) => [n, b.duration])), missing: [...missing], loops: LOOP,
      music: { on: !!song, loop: !!song && song.s.loop, want: songVol, volume: song ? song.g.gain.value : 0, at: song ? (ctx.currentTime - song.began) % song.len : songAt }, grill: fryLook }),
  };
})();

/* ---------- #late: writes down every picture that took over 50 ms, and what the game did just before it. Null (and free) without the flag ---------- */
const log = flags.late ? (() => {
  const KEEP = 300, frames = [], tasks = []; let did = [], prev = 0, js = 0, all, part;
  const fresh = () => ({ pictures: 0, late: 0, worst: 0, runs: {}, blame: {} });
  // what was going on when pictures were late, the likeliest first: "serve 3/4" = done 4 times, and 3 of those pictures were late
  const causes = (c, most) => Object.entries(c.blame).sort(([a, x], [b, y]) => y * y / c.runs[b] - x * x / c.runs[a]).slice(0, most).map(([k, v]) => `${k} ${v}/${c.runs[k]}`);
  const sum = (c, most) => ({ t: +night.t.toFixed(1), pictures: c.pictures, late: c.late, worst: c.worst, causes: causes(c, most) });
  const say = (tag, o) => console.log(tag + ' ' + JSON.stringify(o));
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) if (night) { tasks.push({ t: +night.t.toFixed(2), ms: Math.round(e.duration) }); if (tasks.length > KEEP) tasks.shift(); } }).observe({ entryTypes: ['longtask'] }); } catch (_) { /* not in every browser */ }
  document.addEventListener('visibilitychange', () => { prev = 0; });
  return {
    did(name) { did.push(name); },
    open() { all = fresh(); part = { ...fresh(), from: 0 }; frames.length = tasks.length = 0; did = []; prev = 0; },
    frame(now) { // now = when this picture began; everything in did belongs to the one before it
      if (!playing()) { prev = 0; did = []; return; }
      const ms = prev ? now - prev : 0, names = [...new Set(did)]; did = []; prev = now;
      if (!names.length) names.push('nothing');
      if (ms) for (const c of [all, part]) {
        c.pictures++; for (const k of names) c.runs[k] = (c.runs[k] || 0) + 1;
        if (ms > 50) { c.late++; c.worst = Math.max(c.worst, Math.round(ms)); for (const k of names) c.blame[k] = (c.blame[k] || 0) + 1; }
      }
      if (ms > 50) {
        frames.push({ t: +night.t.toFixed(2), ms: Math.round(ms), js, st: mine(), tips: night.tips, phase: night.phase + (night.rush ? ' rush' : ''), customers: night.customers.length, skewers: night.items.filter(i => i.at !== 'todo' && i.at !== 'plate').length, slots: night.grill.slots.filter(Boolean).length, did: names });
        if (frames.length > KEEP) frames.shift();
      }
      if (now - (part.from ||= now) > 1e4) { say('SCLATE', sum(part, 3)); part = { ...fresh(), from: now }; }
    },
    worked(now) { js = Math.round(performance.now() - now); }, // how much of the picture was the game's own script
    done() { // in pieces, because Android's log cuts long lines
      say('SCLATE-DONE', sum(all, 12));
      for (let i = 0; i < frames.length; i += 12) say('SCLATE-DONE', { from: i, of: frames.length, frames: frames.slice(i, i + 12) });
      if (tasks.length) say('SCLATE-DONE', { tasks: tasks.length, longest: [...tasks].sort((a, b) => b.ms - a.ms).slice(0, 20) });
    },
    read: () => ({ ...sum(all, 12), frames: [...frames], tasks: [...tasks] }),
  };
})() : null;

/* ---------- The parts of the stall that never change ---------- */
const moonAt = p => [6 + p * 88, 80 - Math.sin(p * Math.PI) * 46]; // percent of the sky box
const COALS = A.pic('coals', 'coals') + A.pic('coals', 'coals flip'); // the second one, mirrored, fills a wide slot
function buildScene() {
  $('hand').innerHTML = '<span>' + em('pointer') + '</span>';
  $('tabs').innerHTML = ST.map((k, i) => `<button class="tab" data-tab="${k}" aria-label="${STATION[k].name} station, key ${i + 1}"><span class="nm">${em(STATION[k].icon, 'big-ic')}${STATION[k].name}</span><span class="pips"></span>${YOU}</button>`).join('');
  if (PHONE) return;
  const h = (i, k) => { const v = Math.sin(i * k + 1.7) * 9301.7; return v - Math.floor(v); };
  // Each star twinkles out of step with the ones beside it: a corner of the sky holds two groups.
  const sky = Array.from({ length: 12 }, () => []);
  Array.from({ length: 46 }, (_, i) => ({ i, x: h(i, 12.9898) * 100, y: h(i, 78.233) * 100, late: (i * 0.37) % 4 })).forEach(s => sky[(s.x / 33.4 | 0) * 4 + (s.y / 50 | 0) * 2 + (s.late > 2)].push(s));
  $('skyStars').innerHTML = sky.filter(g => g.length).map(g => { // each group is only as big as its own stars
    const [x, y] = ['x', 'y'].map(k => Math.min(...g.map(s => s[k]))), [w, t] = [['x', x], ['y', y]].map(([k, from]) => Math.max(1, ...g.map(s => s[k] - from)));
    return `<b style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;width:${w.toFixed(2)}%;height:${t.toFixed(2)}%;animation-delay:-${(g.reduce((t, s) => t + s.late, 0) / g.length).toFixed(2)}s">${g.map(s => `<i style="left:${((s.x - x) / w * 100).toFixed(1)}%;top:${((s.y - y) / t * 100).toFixed(1)}%;--d:${1.5 + (s.i % 4) * 0.7}px"></i>`).join('')}</b>`;
  }).join('');
  $('street').innerHTML = A.pic('street', 'fill'); $('beam').innerHTML = A.pic('roof', 'fill'); $('counterPic').innerHTML = A.pic('counter', 'fill');
  for (const p of document.querySelectorAll('.post')) p.innerHTML = A.pic('post', 'fill');
  // the string of lights hangs in soft loops under the beam
  $('lights').innerHTML = [0, 1, 2, 3].map(k => `<b style="animation-delay:-${(k * 0.7 + 2.7) % 3}s">${Array.from({ length: 17 }, (_, i) => { const p = i / 16, loop = (p * 4) % 1; return i % 4 === k ? A.pic('bulb', 'bulb', `left:${2 + p * 95}cqw;top:calc(${(Math.sin(loop * Math.PI) * 3).toFixed(2)}*var(--v))`) : ''; }).join('')}</b>`).join('');
  $('lanterns').innerHTML = [25.8, 50, 74.2].map((x, i) => `<div class="lantern" style="left:${x}cqw;animation-delay:-${i * 1.3}s"><div class="halo"></div>${A.pic('lantern', 'wide')}</div>`).join('');
  // the dotted path of the moon, with a coin where the double tips begin (put in its place when a night opens)
  $('moon').innerHTML = A.pic('moon', 'fill');
  $('sky').insertAdjacentHTML('afterbegin', Array.from({ length: 15 }, (_, i) => { const [x, y] = moonAt(i / 14); return `<i class="dot" style="left:${x}%;top:${y}%"></i>`; }).join('') + `<span class="mark" id="rushMark">${em('coin')}</span>`);
  $('tBoard').innerHTML = A.pic('cuttingboard', 'wide'); $('tKnife').innerHTML = em('knife'); $('tGrill').innerHTML = A.pic('grill', 'wide'); $('tTray').innerHTML = A.pic('saucetray', 'wide');
  $('x2').textContent = '×2'; $('tPlate').innerHTML = A.pic('plate', 'wide');
  $('help').innerHTML = em('question');
}

/* ---------- Where things are in the stall view (measured again only when the size changes) ---------- */
let spotAt = null;
function measure() {
  if (PHONE) { const p = $('view').getBoundingClientRect(); $('app').style.setProperty('--pu', Math.min(p.width / 100, p.height * 0.0145).toFixed(2) + 'px'); return seen.clear(); }
  const tv = $('tv').getBoundingClientRect(), c = {};
  if (!tv.width) return;
  for (const el of document.querySelectorAll('#counter .st[data-st]')) {
    const r = el.getBoundingClientRect(), z = el.querySelector('.zone').getBoundingClientRect();
    c[el.dataset.st] = { x: r.left - tv.left, w: r.width, zx: z.left - tv.left, zy: z.top - tv.top, zw: z.width, zh: z.height };
  }
  const sky = $('sky'), j = $('jar').getBoundingClientRect(), p = $('panel').getBoundingClientRect();
  spotAt = { sky: [sky.clientWidth, sky.clientHeight], w: tv.width, h: tv.height, st: c, jar: [j.left - tv.left + j.width / 2, j.top - tv.top + j.height * 0.55] };
  $('app').style.setProperty('--pu', Math.min(p.width / 100, p.height * 0.0095).toFixed(2) + 'px'); // the panel's unit, for the hand and what a finger carries
  seen.clear();
}
const custX = spot => 1.6 + spot * 24.2 + 12.1; // centre, percent of the view's width

/* ---------- Redraw helpers: only touch the page when something changed ---------- */
const seen = new Map();
let stirred = 0, writes = 0; // when something on the page last changed its place or its content, and how often it has
function put(el, key, html) { if (seen.get(key) === html) return false; seen.set(key, html); if (log) log.did('put ' + ({ b: 'order bubble', f: 'customer', k: 'stall skewer' }[key.replace(/\d+$/, '')] || key.replace(/^p:/, '').replace(/^c(?=[a-z]+$)/, 'sticks '))); el.innerHTML = html; stirred = performance.now(); writes++; return true; }
function setClass(el, name, on) { if (el.classList.contains(name) !== !!on) { el.classList.toggle(name, !!on); stirred = performance.now(); } }
// Plays a short animation again. The class goes when the animation is over, so the page only has to be measured when it is still running.
const PLAYS = { in: 'slide', go: 'chopit', hop: 'hop', no: 'no' }, over = new WeakSet();
function replay(el, cls) {
  if (!el) return; if (log) log.did('replay ' + cls);
  if (el.classList.contains(cls)) { el.classList.remove(cls); void el.offsetWidth; }
  el.classList.add(cls);
  if (over.has(el)) return; over.add(el);
  el.addEventListener('animationend', e => { for (const c in PLAYS) if (PLAYS[c] === e.animationName && (e.target === el || c === 'hop')) el.classList.remove(c); });
}
const at = (x, y, extra = '') => `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ${extra}`;
// how far along a skewer is, as options for the drawing
const look = it => ({ stick: !['todo', 'board', 'help'].includes(it.at), marks: ['to-sauce', 'sauce', 'to-serve', 'pass', 'plate'].includes(it.at) ? 2 : 0, sauce: ['to-serve', 'pass', 'plate'].includes(it.at) ? it.sauce : null });
const wish = it => A.icon(it.food, { stick: true }) + em(it.sauce); // one ordered item: the skewer and its sauce
const finished = it => A.icon(it.food, { stick: true, marks: 2, sauce: it.sauce }); // the same thing as one picture, the way it looks when it is done

// an order: a row for everything still to be made, and one line of small ticks for what is on its plate
const orderList = its => { const done = its.filter(i => i.at === 'plate').length; return its.filter(i => i.at !== 'plate').map(i => `<div class="chip">${wish(i)}</div>`).join('') + (done ? `<div class="ticks">${em('tick').repeat(done)}</div>` : ''); };

/* ---------- The stall view ---------- */
const people = new Map(), tokens = new Map();
let jarShown = 0;
/** The three lanterns fill with light as good work comes in, whoever did it. After all three the line cheers and they are dark again. */
function lanterns() {
  const g = night.glow; if (seen.get('glow') === g) return; seen.set('glow', g);
  [...$('lanterns').children].forEach((el, i) => { const on = g >= i + 1 - 1e-6; setClass(el, 'lit', on); el.firstChild.style.opacity = on ? 1 : Math.max(0, g - i) * 0.55; });
}
function tags(html = k => (party ? party.who(k) : []).map(i => A.badge(i)).join('')) { for (const el of document.querySelectorAll('#counter .crew')) put(el, 'w' + el.dataset.crew, html(el.dataset.crew)); } // who is where, under each station
function drawTv() {
  if (PHONE) return; // the stall is on the TV
  if (!spotAt) measure();
  if (!spotAt) return;
  lanterns();
  const n = night, S = spotAt, [mx, my] = moonAt(Math.min(1, n.t / n.len)), moon = at(mx / 100 * S.sky[0], my / 100 * S.sky[1]);
  if (seen.get('moon') !== moon) { seen.set('moon', moon); $('moon').style.transform = moon; }
  setClass($('tv'), 'rush', n.rush && n.phase !== 'over');
  // Each thing is shown once: Serve has the orders on its plates, so the bubbles go; Chop and Grill have no use for the sauces, so those step back.
  const here = mine(), holdsPlate = !!(n.serve.hand && n.serve.hand.plate) && here === 'serve';
  setClass($('tv'), 'at-serve', here === 'serve'); setClass($('tv'), 'food-only', here === 'prep' || here === 'grill'); setClass($('tv'), 'sauce-only', here === 'sauce'); setClass($('tv'), 'give', holdsPlate);
  for (const c of n.customers) {
    let el = people.get(c.ticket);
    if (!el) {
      if (log) log.did('customer in');
      el = document.createElement('div'); el.className = 'cust'; el.style.transform = `translateX(${S.w * 1.02}px)`;
      el.innerHTML = `<div class="bubble"></div><button class="fig" data-act="person" data-v="${c.ticket}" aria-label="Customer ${c.ticket}"></button>`;
      el.dataset.who = who(c); $('folkTv').append(el); people.set(c.ticket, el);
      put(el.lastChild, 'f' + c.ticket, A.pic(figure(c), 'body') + A.ticket(c.ticket));
      if (!looping) void el.offsetWidth; // drawn from a press, so no picture comes before the next step: without this the customer would pop up instead of walking
      continue; // still out of sight: the order and the walk come with the next picture
    }
    const x = `translateX(${(c.spot * 0.242 * S.w).toFixed(1)}px)`;
    if (el.style.transform !== x) el.style.transform = x;
    put(el.firstChild, 'b' + c.ticket, orderList(R.ticketItems(n, c.ticket)));
    if (el.lastChild.disabled !== (here !== 'serve')) el.lastChild.disabled = here !== 'serve'; // people can be tapped from Serve only
    put(el.lastChild, 'f' + c.ticket, A.pic(figure(c), 'body') + A.ticket(c.ticket));
  }
  for (const [t, el] of people) if (!R.customerOf(n, t)) { // served: walk away happy
    if (log) log.did('customer out');
    people.delete(t); seen.delete('b' + t); seen.delete('f' + t);
    el.classList.add('away'); el.firstChild.style.visibility = 'hidden'; el.lastChild.disabled = true; el.lastChild.removeAttribute('data-act');
    el.lastChild.innerHTML = A.pic(el.dataset.who + '-wave', 'body');
    el.style.transform += ` translate(-${S.w * 0.16}px,4%) scale(.8)`; el.style.opacity = 0;
    setTimeout(() => el.remove(), 1200);
  }
  const live = new Set();
  for (const it of n.items) {
    if (it.at === 'todo') continue;
    live.add(it.id);
    let el = tokens.get(it.id);
    if (!el) { el = document.createElement('div'); el.className = 'tok'; $('toks').append(el); tokens.set(it.id, el); }
    const slot = it.at === 'slot' ? n.grill.slots.find(s => s && s.item === it.id) : null, how = slot && R.slotLook(slot), trouble = how === 'smoke' || how === 'burnt', o = look(it);
    if (slot) { o.marks = slot.side + (how !== 'raw'); o.burnt = slot.burnt; }
    put(el, 'k' + it.id, A.icon(it.food, o) + (trouble ? A.pic('smoke', 'wisp') : ''));
    const [x, y, size, st] = tokenSpot(n, it), tr = at(x, y, `scale(${size || 0.5})`);
    setClass(el, 'gone', !size || (st === here && !trouble && !it.at.startsWith('to-'))); // what is waiting is counted on the station buttons, and your own work is in the panel (but smoke is seen everywhere)
    if (el.dataset.tr !== tr) { el.dataset.tr = tr; el.style.transform = tr; }
  }
  for (const [id, el] of tokens) if (!live.has(id)) { tokens.delete(id); seen.delete('k' + id); el.style.opacity = 0; el.style.transform += ' translateY(-120%)'; setTimeout(() => el.remove(), 700); }
  if (seen.get('jar') !== jarShown) { // the jar fills up as the tips come in
    seen.set('jar', jarShown); $('jarnum').textContent = jarShown;
    put($('jarPic'), 'jarpic', A.pic('jar-' + (jarShown ? Math.min(5, 1 + Math.floor(jarShown / R.starGoals(n)[2] * 4.01)) : 0), 'wide'));
  }
}
function tokenSpot(n, it) { // [x, y, size (0 = not drawn), station]
  const S = spotAt.st, on = (st, fx = 0.5, fy = 0.5, size = 1) => [S[st].zx + S[st].zw * fx, S[st].zy + S[st].zh * fy, size, st];
  if (it.at === 'board') return on('prep');
  if (it.at === 'slot') { const g = n.grill.slots; return g.length > 2 ? on('grill', 0.17 + 0.33 * g.findIndex(s => s && s.item === it.id), 0.5, 0.85) : on('grill', g.findIndex(s => s && s.item === it.id) ? 0.72 : 0.28); }
  if (it.at === 'sauce' && n.sauce.cur && n.sauce.cur.item === it.id) return on('sauce');
  if (it.at === 'pass' && n.serve.tray[0] === it.id) return on('serve');
  if (it.at.startsWith('to-')) return on(it.at.slice(3), 0.5, 0.5, 0.9);
  return on({ grill: 'grill', sauce: 'sauce', pass: 'serve', plate: 'serve', help: n.help.prep && n.help.prep.item === it.id ? 'prep' : 'sauce' }[it.at], 0.5, 0.5, 0);
}
const BUMP = [{ transform: 'none', easing: 'ease' }, { transform: 'translateY(-14%)', offset: 0.4, easing: 'ease' }, { transform: 'none' }];
function flyCoins(spot, tip) {
  if (log) log.did('flyCoins');
  if (!spotAt) { jarShown = night.tips; return; }
  const from = [custX(spot) / 100 * spotAt.w, spotAt.h * 0.6], to = spotAt.jar, tv = $('tv'), C = 'translate(-50%,-50%) ';
  const p = document.createElement('div'); p.className = 'plus'; p.textContent = '+' + tip; tv.append(p);
  p.animate([{ transform: at(from[0], from[1], C + 'scale(.4)'), opacity: 0 }, { transform: at(from[0], from[1] - 30, C + 'scale(1.15)'), opacity: 1, offset: 0.25 }, { transform: at(from[0], from[1] - 46, C), opacity: 1, offset: 0.75 }, { transform: at(from[0], from[1] - 60, C), opacity: 0 }], 1500).onfinish = () => p.remove();
  const many = Math.min(7, 2 + Math.floor(tip / 6)), start = jarShown, end = night.tips, mine = night;
  for (let i = 0; i < many; i++) {
    const c = document.createElement('div'); c.className = 'coin'; c.innerHTML = em('coin'); c.style.opacity = 0; tv.append(c);
    const mx = (from[0] + to[0]) / 2, my = Math.min(from[1], to[1]) - spotAt.h * (0.12 + 0.03 * (i % 3));
    c.animate([{ transform: at(from[0], from[1], C + 'scale(.5)'), opacity: 1 }, { transform: at(mx, my, C + 'rotate(200deg)'), opacity: 1 }, { transform: at(to[0], to[1], C + 'scale(.6) rotate(380deg)'), opacity: 1 }], { duration: 750, delay: i * 80, easing: 'ease-in-out' }).onfinish = () => {
      c.remove(); if (night === mine && jarShown < end) jarShown = Math.max(jarShown, Math.round(start + (end - start) * (i + 1) / many));
      if (log) log.did('coin lands');
      $('jarPic').animate(BUMP, 300); // coins land faster than the jar settles, and starting it again this way needs no measuring
      if (i === 0) sound.coin();
    };
  }
}
let bannerTimer = 0;
function banner(html) { if (PHONE) return; if (log) log.did('banner'); const b = $('banner'); b.innerHTML = html; b.classList.add('on'); clearTimeout(bannerTimer); bannerTimer = setTimeout(() => b.classList.remove('on'), 2600); }

/* ---------- Your station ---------- */
let shown = null; // the station whose view is on the page
const mine = () => here;
const others = () => party ? party.seated() : 0; // how many people play on phones
const heard = k => here === k || (!here && !!night && night.crew[k] === 'you'); // whose work is heard here: your own, or everybody's when all play on phones
// what a customer looks like right now: the smile, or a wave or a shrug for a moment
const poses = new Map();
const figure = c => { const p = poses.get(c.ticket); return who(c) + '-' + (p && p.till > performance.now() ? p.pose : R.smileOf(c)); };
const tools = (act, list, pic) => `<div class="tools">${list.map(f => `<button class="tool" data-act="${act}" data-v="${f}" aria-label="${NAME[f]}">${pic(f)}${act === 'brush' ? em('brush', 'brush') : ''}</button>`).join('')}</div>`;
// Every station has the same paper slip on top: the one thing to do now, in big words. The helper robot stands at its end when it lends a hand.
const NOW = '<div class="now"><div id="now"></div><div class="mate" id="mate" aria-hidden="true"></div></div>', REST = '<div class="rest" id="rest"></div>';
const SHELL = { // the parts of each station's view that stay put
  prep: () => `${NOW}<div class="work board" id="work" data-zone="board">${A.nine('board', 34)}<div id="dish"></div>${REST}</div>${tools('pick', R.FOODS, f => A.icon(f))}`,
  grill: () => `${NOW}<div class="work grill" id="work">${[0, 1, 2].map(i => `<button class="slot" id="slot${i}" data-act="slot" data-v="${i}" aria-label="Grill place ${i + 1}"></button>`).join('')}${REST}</div>`,
  sauce: () => `${NOW}<div class="work sauce" id="work" data-zone="skewer">${A.nine('tray', 42)}<div id="dish"></div>${REST}</div>${tools('brush', R.SAUCES, s => em(s))}`,
  serve: () => `${NOW}${PHONE ? '<div class="line" id="line"></div>' : ''}<div class="plates" id="plates"></div><div class="tray"><div class="strip" id="strip"></div>${REST}</div>`,
};
function drawPanel() {
  const n = night, st = mine();
  if (shown !== (st || 'none')) {
    shown = st || 'none'; if (PHONE) $('app').dataset.st = shown;
    for (const k of [...seen.keys()]) if (k.startsWith('p:')) seen.delete(k);
    if (log) log.did('new view');
    $('view').innerHTML = st ? SHELL[st]() : `<div class="watch">${em('helper')}<div>The bots run every station.<br>Tap one to take over!</div></div>`;
    replay($('view'), 'in'); dropDrag(); if (PHONE) measure();
  }
  if (st) {
    VIEW[st](n);
    setClass($('mate'), 'on', n.helping[st] > 0); setClass($('mate').parentNode, 'helped', n.helping[st] > 0); put($('mate'), 'p:mate', em('helper'));
    rest(n, st);
    guide(n, st);
  } else guide(n, null);
}
function drawTabs() { // which station is yours, and what is waiting at each
  const n = night, st = mine();
  for (const t of $('tabs').children) {
    const k = t.dataset.tab; setClass(t, 'on', k === st);
    put(t.querySelector('.pips'), 'c' + k, '<i></i>'.repeat(Math.min(5, R.load(n, k))));
  }
}
const now = html => put($('now'), 'p:now', html);
const quiet = text => (night.phase === 'closing' ? 'Last orders!' : text);
// Nothing to do here for a moment: one button, to the station with the most waiting. It keeps still while it is on.
let restFor = null, restSince = 0;
function rest(n, st) {
  const idle = !R.hasMove(n, st) && !R.load(n, st) && !(st === 'serve' && n.customers.some(R.canWave));
  if (!idle) restFor = null, restSince = n.t;
  else if (n.t - restSince > 1.2) {
    if (!restFor || restFor === st || !R.load(n, restFor)) restFor = ST.filter(s => s !== st).sort((a, b) => R.load(n, b) - R.load(n, a))[0];
    if (!R.load(n, restFor)) restFor = null;
  }
  setClass($('view'), 'idle', idle);
  put($('rest'), 'p:rest', restFor ? `<button class="hop" data-act="hop" data-v="${restFor}">${em(STATION[restFor].icon)}Help at ${STATION[restFor].name}</button>` : '');
}

// raw, just right (with its middle marked) and smoking, as long as they last; the pointer walks along on top
const METER = (({ cook, right, middle, smoke }) => `<div class="meter"><i class="raw" style="flex:${cook};background-color:${A.METER.raw}"></i><i class="ok" style="flex:${right};background-color:${A.METER.right}"><b class="middle" style="width:${(100 * middle / right).toFixed(1)}%"></b></i><i class="hot" style="flex:${smoke};background-color:${A.METER.smoke}"></i><u><b></b></u></div>`)(R.TUNE);
// How the food on the grill looks after so many seconds: the pointer, the grill marks coming up and the darkening. Only see-through-ness, place and
// brightness change, which the TV does without painting anything again.
function cooked(slot, cook, fresh) {
  const T = R.TUNE, part = (from, len) => Math.min(1, Math.max(0, (cook - from) / len)), done = part(0, T.cook + 0.4), dark = part(T.cook + T.right - 0.3, T.smoke);
  if (fresh || !slot.parts) { slot.parts = [['.meter u', 'transform'], ['.next', 'opacity'], ['.food', 'filter']].map(([q, k]) => ({ el: slot.querySelector(q), k })); slot.parts[2].el.style.willChange = 'filter'; }
  [`translateX(${(100 * cook / (T.cook + T.right + T.smoke)).toFixed(1)}%)`, done.toFixed(2), `brightness(${(1.04 - 0.1 * done - 0.5 * dark).toFixed(2)})`]
    .forEach((v, i) => { const p = slot.parts[i]; if (p.was !== v) p.el.style[p.k] = p.was = v; });
}
const REMOTE = !!(window.thsApp && window.thsApp.tv && window.thsApp.tv()); // on a TV with only a remote nobody can tap or swipe, so the words say OK
const VIEW = {
  prep(n) {
    const b = n.prep.board, id = b ? b.item : n.prep.todo[0], it = id && R.itemOf(n, id);
    put($('dish'), 'p:dish', b ? A.food(it.food, { cuts: b.cuts }) : '');
    now(b ? (REMOTE ? 'Press OK to cut' : 'Cut on the lines') : it ? 'Pick the ' + NAME[it.food].toLowerCase() + A.icon(it.food) : quiet('All chopped!'));
  },
  grill(n) {
    const g = n.grill, next = g.queue.length ? R.itemOf(n, g.queue[0]) : null; let say = '', lesson = '', top = 0, first = true;
    setClass($('work'), 'three', g.slots.length > 2); $('slot2').hidden = g.slots.length < 3;
    g.slots.forEach((s, i) => {
      const el = $('slot' + i), l = R.slotLook(s), offer = !s && next && first; if (!s) first = false; // the next skewer is offered in one place only
      if (!s) put(el, 'p:slot' + i, COALS + (offer ? `<div class="do">Put it on</div>${A.food(next.food, { cls: 'ghost' })}` : ''));
      else {
        const it = R.itemOf(n, s.item);
        const fresh = put(el, 'p:slot' + i, COALS + (s.burnt ? `<div class="do">Toss it</div>${A.food(it.food, { burnt: true })}${A.pic('bin', 'bin')}`
          : `<div class="do">${s.side ? 'Take off' : 'Flip'}</div>${A.food(it.food, { marks: s.side, next: s.side + 1 })}<div class="puff"></div><div class="wisps">${A.pic('smoke', 'wisp')}${A.pic('smoke', 'wisp')}</div>${METER}`));
        if (!s.burnt) cooked(el, s.cook, fresh);
        const does = s.burnt ? 'Toss it' : s.side ? 'Take it off' : 'Flip it', rank = { raw: 0, burnt: 1, right: 2, smoke: 3 }[l];
        if (rank > top) { top = rank; say = l === 'smoke' ? does + ', it smokes' : does; }
        if (l === 'raw' && !taught.has('grill')) lesson = s.side ? 'Take off in the middle' : 'Flip in the middle';
      }
      setClass(el, 'free', !s); setClass(el, 'offer', offer); setClass(el, 'ready', l === 'right'); setClass(el, 'smoke', l === 'smoke'); setClass(el, 'burnt', l === 'burnt');
    });
    now(say || (next && !first ? 'Put one on the grill' : g.slots.some(Boolean) ? lesson || 'Let it cook…' : quiet('The grill is free!')));
  },
  sauce(n) {
    const s = n.sauce, c = s.cur, it = c && R.itemOf(n, c.item);
    put($('dish'), 'p:dish', it ? A.food(it.food, { painted: c.painted, marks: 2 }) : '');
    for (const b of document.querySelectorAll('.tool')) setClass(b, 'sel', b.dataset.v === s.brush);
    now(!it ? quiet('All brushed!') : s.brush !== it.sauce ? 'Pick the ' + NAME[it.sauce].toLowerCase() + em(it.sauce) : c.side ? 'Now the other side!' : REMOTE ? 'Press OK to brush' : 'Swipe across!');
  },
  serve(n) {
    const h = n.serve.hand, holdsItem = h && h.item, holdsPlate = h && h.plate, tray = n.serve.tray.map(id => R.itemOf(n, id));
    if (PHONE) put($('line'), 'p:line', [0, 1, 2, 3].map(i => n.customers.find(c => c.spot === i)).map(c => c ? `<button class="fig" data-act="person" data-v="${c.ticket}" aria-label="Customer ${c.ticket}">${A.pic(figure(c), 'body')}${A.ticket(c.ticket)}</button>` : '<i></i>').join('')); // (on the TV they stand at the stall)
    put($('plates'), 'p:plates', [0, 1, 2, 3].map(i => n.customers.find(c => c.plate === i)).map(c => {
      if (!c) return '<div class="plate none"></div>';
      const full = c.ready !== null, steamy = full && c.ready <= R.TUNE.steam;
      return `<button class="plate ${full ? 'ready' : ''} ${holdsPlate === c.ticket ? 'held' : ''}" data-act="plate" data-v="${c.ticket}" aria-label="Plate ${c.ticket}">${A.nine('dish', 40)}${A.ticket(c.ticket)}<div class="bits">${R.ticketItems(n, c.ticket).map(i => `<div class="bit ${i.at === 'plate' ? 'got' : 'miss'}" role="img" aria-label="${NAME[i.food]} with ${NAME[i.sauce]}">${finished(i)}</div>`).join('')}</div>${steamy ? '<i class="puff"></i><i class="puff"></i>' : ''}</button>`;
    }).join(''));
    put($('strip'), 'p:strip', tray.slice(0, 3).map((i, k) => `<button class="card ${!k && !h ? 'next' : ''} ${holdsItem === i.id ? 'held' : ''}" data-act="take" data-v="${i.id}" aria-label="${NAME[i.food]} with ${NAME[i.sauce]}">${finished(i)}</button>`).join(''));
    now(holdsPlate ? 'Give it to ' + A.ticket(holdsPlate) : holdsItem ? 'Find its plate' : n.customers.some(c => c.ready !== null) ? (REMOTE ? 'Pick' : 'Tap') + ' the full plate' : tray.length ? (REMOTE ? 'Pick' : 'Tap') + ' the skewer' : n.customers.some(R.canWave) ? 'Wave hello!' + em('hand') : quiet(n.customers.length ? 'More is on the way…' : 'Nobody waiting yet…'));
  },
};

/* ---------- The guide: a white ring on the next thing to touch, and a hand that points at it from beside ---------- */
// [what gets the ring, what the hand points at (the same unless given), sideways place 0..1, sweep]
function guideSpot(n, st) {
  const q = s => document.querySelector(s), dish = () => $('dish').firstElementChild;
  if (st === 'prep') {
    const b = n.prep.board;
    return b ? [null, dish(), A.CUT_X(b.cuts.indexOf(false)) / 240] : n.prep.todo.length ? [q(`.tool[data-v="${R.itemOf(n, n.prep.todo[0]).food}"]`)] : null;
  }
  if (st === 'grill') {
    const el = q('.slot.smoke') || q('.slot.ready') || q('.slot.burnt') || q('.slot.offer'), aim = !taught.has(st) && q('.slot .middle'); // the very first time it points at the part to aim for
    return el ? [el, el.querySelector('.food')] : aim ? [null, aim] : null;
  }
  if (st === 'sauce') {
    const c = n.sauce.cur; if (!c) return null;
    const want = R.itemOf(n, c.item).sauce;
    return n.sauce.brush !== want ? [q(`.tool[data-v="${want}"]`)] : [null, dish(), 0.5, true];
  }
  const h = n.serve.hand, fig = t => q(`.fig[data-v="${t}"]`), plate = t => q(`.plate[data-v="${t}"]`);
  if (h && h.plate) return [fig(h.plate)];
  if (h) { const it = R.itemOf(n, h.item), c = n.customers.find(c => R.wants(n, c.ticket, it)); return c ? [plate(c.ticket)] : null; }
  const c = n.customers.find(c => c.ready !== null), w = n.customers.find(R.canWave);
  return c ? [plate(c.ticket)] : n.serve.tray.length ? [q('#strip .card')] : w ? [fig(w.ticket)] : null;
}
// Four places for the hand, by the way it points; its box is measured from the picture, with the fingertip at 0,0. It takes the first
// one where it covers no button, word or picture. Where all four are taken the ring is enough.
const HAND = { up: [0, -0.22, 0, 0.45, 0.96], left: [-90, 0, -0.45, 0.96, 0.22], down: [180, -0.45, -0.96, 0.22, 0], right: [90, -0.96, -0.22, 0, 0.45] };
let ringed = null, handAt = { key: null, t: 0 };
function guide(n, st) {
  const hand = $('hand'), spot = st && !drag && (!taught.has(st) || n.still[st] > 3) ? guideSpot(n, st) : null, ring = spot && spot[0];
  if (ringed !== ring) { if (ringed) ringed.classList.remove('ring'); if (ring) ring.classList.add('ring'); ringed = ring; }
  else if (ring) setClass(ring, 'ring', true);
  const el = spot && (spot[1] || ring);
  if (!el) { setClass(hand, 'on', false); handAt.key = null; return; }
  const t = performance.now();
  if (handAt.key !== el || t - handAt.t > (t - stirred < 1500 ? 200 : 2000)) { // look again while things around it move
    if (log) log.did('guide looks');
    handAt = { key: el, t, way: null };
    const r = el.getBoundingClientRect(), z = 15 * parseFloat($('app').style.getPropertyValue('--pu')), cx = r.left + r.width * (spot[2] ?? 0.5), cy = r.top + r.height / 2, gap = 4;
    const walls = [...document.querySelectorAll('#app button,#dish .food,.slot .food,.slot .do,.slot .meter,.slot .bin,.now,.stub,.bubble,.sky .moon')].filter(w => w !== el && !(w.contains(el) && w !== $('app'))).map(w => ({ w, r: w.getBoundingClientRect() })).filter(o => o.r.width);
    walls.push({ r });
    for (const way of ['up', 'left', 'down', 'right']) {
      const [, x0, y0, x1, y1] = HAND[way], x = way === 'left' ? r.right + gap : way === 'right' ? r.left - gap : cx, y = way === 'up' ? r.bottom + gap : way === 'down' ? r.top - gap : cy, sway = spot[3] ? r.width * 0.36 : 0;
      const b = [x + x0 * z - sway, y + y0 * z, x + x1 * z + sway, y + y1 * z];
      if (spot[3] && (way === 'left' || way === 'right')) continue;
      if (b[0] < 2 || b[1] < 2 || b[2] > innerWidth - 2 || b[3] > innerHeight - 2 || walls.some(({ w, r }) => r.left < b[2] - 1 && r.right > b[0] + 1 && r.top < b[3] - 1 && r.bottom > b[1] + 1 && (!w || getComputedStyle(w).opacity > 0.05))) continue;
      handAt.way = way; handAt.x = x; handAt.y = y; handAt.sway = sway; break;
    }
  }
  setClass(hand, 'on', !!handAt.way);
  if (!handAt.way) return;
  const tr = at(handAt.x - handAt.sway * Math.cos(t / 1000 * 2.4), handAt.y, `rotate(${HAND[handAt.way][0]}deg)`);
  if (handAt.tr !== tr) hand.style.transform = handAt.tr = tr;
}
function learned(st) { if (!taught.has(st)) { taught.add(st); keep.set('taught', [...taught].join()); } }

function pop(text, icon) { // a big friendly word over the station
  const p = document.createElement('div'); p.className = 'popt'; p.innerHTML = (icon ? em(icon) : '') + text; $('pops').replaceChildren(p);
  p.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 0 }, { transform: 'translate(-50%,-52%) scale(1.15)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-55%)', opacity: 1, offset: 0.7 }, { transform: 'translate(-50%,-75%)', opacity: 0 }], 950).onfinish = () => p.remove();
}
function tossed(slot, food) { // the burnt one drops into the bin, and both are gone
  const s = $('slot' + slot), w = $('work'); if (!s || !w) return;
  const a = s.getBoundingClientRect(), b = w.getBoundingClientRect(), d = document.createElement('div');
  d.className = 'tossed'; d.style.cssText = `left:${a.left - b.left - w.clientLeft}px;top:${a.top - b.top - w.clientTop}px;width:${a.width}px;height:${a.height}px`;
  d.innerHTML = `<span>${A.icon(food, { burnt: true, stick: true })}</span>${A.pic('bin', 'bin')}`; w.append(d);
  d.firstChild.animate([{ top: '36%', opacity: 1 }, { top: '76%', opacity: 1, offset: 0.8 }, { top: '80%', opacity: 0 }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
  d.animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], 1000).onfinish = () => d.remove();
}
function toolAt(cls, pic, x, y, frames, ms) { // a knife or brush that shows for a moment where it was used
  const w = $('work'); if (!w) return;
  const d = document.createElement('div'); d.className = cls; d.innerHTML = em(pic); w.append(d);
  d.animate(frames.map(f => ({ transform: at(x, y, f[0]), opacity: f[1] })), ms).onfinish = () => d.remove();
}

/* ---------- What happened: events from the rules become sights and sounds ---------- */
function pose(ticket, p) { poses.set(ticket, { pose: p, till: performance.now() + 1300 }); replay(people.get(ticket) && people.get(ticket).lastChild, 'hop'); }
const shake = sel => replay(document.querySelector(sel), 'no');
function react(ev) {
  const you = ev.who === 'you', st = mine(); if (log) log.did('event ' + ev.e);
  if ((PHONE || !others()) && (you || ev.e === 'middle' || ev.e === 'perfect')) if (ev.e === 'middle' ? st === 'grill' && night.grill.slots[ev.slot] && !night.grill.slots[ev.slot].mate : ev.e !== 'perfect' || ev.st === st) buzz(ev.e);
  switch (ev.e) {
    case 'arrive': sound.hello(); break;
    case 'pick': if (you) sound.pick(); break;
    case 'wrongFood': if (you) { sound.no(); shake(`.tool[data-v="${ev.food}"]`); shake('#now'); } break;
    case 'chop': replay($('tKnife'), 'go'); if (you) { sound.chop(ev.neat); if (ev.neat) pop('Neat!'); } break;
    case 'perfect': if (heard(ev.st)) sound.perfect(); if (ev.st === st) pop('Perfect!', 'sparkle'); break;
    case 'pass': if (you && st === ev.st) learned(ev.st); break;
    case 'drop': if (you) sound.sizzle(); break;
    case 'burnt': if (heard('grill')) sound.burnt(); if (st === 'grill') buzz('burnt'); break;
    case 'toss': if (heard('grill')) sound.toss(); if (st === 'grill') tossed(ev.slot, ev.food); break;
    case 'early': if (you) { sound.no(); shake(`#slot${ev.slot} .food`); pop('Not yet…'); } break;
    case 'flip': if (heard('grill')) { sound.flip(); if (st !== 'grill') { if (ev.perfect) sound.perfect(); break; } const f = document.querySelector(`#slot${ev.slot} .food`); if (f) f.animate([{ transform: 'translateY(0) scaleY(1)' }, { transform: 'translateY(-60%) scaleY(-.2)' }, { transform: 'translateY(0) scaleY(1)' }], 330); if (ev.perfect) { sound.perfect(); pop('Perfect flip!', 'sparkle'); } } break;
    case 'off': if (you) sound.pick(); break;
    case 'brush': if (you) sound.pick(); break;
    case 'noBrush': if (you) { sound.no(); document.querySelectorAll('.tool').forEach(b => replay(b, 'no')); } break;
    case 'dab': if (you) sound.dab(ev.piece); break;
    case 'roll': if (st === 'sauce') { const f = $('dish').firstElementChild; if (f) f.animate([{ transform: 'scaleY(1)' }, { transform: 'translateY(-25%) scaleY(.1)' }, { transform: 'scaleY(1)' }], 260); if (you) sound.sizzle(); } break;
    case 'wipe': if (you) { sound.no(); pop('Wipe it!'); } break;
    case 'pass-in': case 'plate': if (heard('serve')) sound.ding(); break;
    case 'take': case 'hold': case 'place': if (heard('serve')) sound.pick(); break;
    case 'noFit': if (you) { sound.no(); shake(`.plate[data-v="${ev.ticket}"]`); pop('Not on this plate'); } break;
    case 'notFull': if (st === 'serve') { sound.no(); shake(`.plate[data-v="${ev.ticket}"]`); pop(night.serve.tray.length ? 'Take a skewer first' : 'Not full yet…'); } break;
    case 'shrug': pose(ev.ticket, 'shrug'); if (you) { sound.no(); shake(`.fig[data-v="${ev.ticket}"]`); pop('Not mine!'); } break;
    case 'wave': pose(ev.ticket, 'wave'); sound.hello(); break;
    case 'serve': { const n = night; requestAnimationFrame(() => { if (night === n) flyCoins(ev.spot, ev.tip); }); } if (you && st === 'serve') learned('serve'); break; // the coins start one picture after the customer turns to go
    case 'lamp': if (ev.lit < 3) sound.star(ev.lit - 1); break;
    case 'cheer': { sound.rush(); for (const c of night.customers) pose(c.ticket, 'wave'); if (!PHONE) { banner(em('lantern') + 'Everyone cheers! +' + ev.tip); const start = jarShown; setTimeout(() => { if (jarShown === start) jarShown = night.tips; }, 600); } break; }
    case 'rush': sound.star(2); banner(em('coin') + 'Rush hour! Double tips'); break;
    case 'closing': banner('Last orders!'); break;
    case 'over': showCard(); break;
  }
}

/* ---------- Touch, mouse and keys ---------- */
let drag = null, strokeNo = 1;
const playing = () => night && !paused && screenName === 'play' && night.phase !== 'over';
function press(act, v) {
  if (!playing()) return;
  const h = night.serve.hand;
  if (act === 'pick') { if (night.prep.board) sound.no(); else move('pick', v); }
  else if (act === 'hop') goTo(v);
  else if (act === 'slot') { const s = night.grill.slots[+v]; move('tapSlot', +v, s ? +s.cook.toFixed(2) : 0); }
  else if (act === 'brush') move('brush', v);
  else if (act === 'take') { if (h && h.item === +v) move('hold', null); else move('take', +v); }
  else if (act === 'plate') { if (h && h.item) move('place', +v); else move('hold', h && h.plate === +v ? null : +v); }
  else if (act === 'person') { if (h && h.plate) move('serve', +v); else if (mine() === 'serve' && !move('wave', +v) && h) { sound.no(); shake('#plates'); } }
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
  toolAt('blade', 'knife', e.clientX - w.left, e.clientY - w.top, [['translate(-30%,-95%) rotate(18deg)', 1], ['translate(-30%,-55%) rotate(-8deg)', 1], ['translate(-30%,-70%)', 0]], 230);
  move('chop', best, Math.abs(x - A.CUT_X(best)) < 14);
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
    if ((!s.brush || s.cur.painted[i] !== s.brush) && move('dab', i, drag.id)) toolAt('brushy', 'brush', e.clientX - w.left, e.clientY - w.top, [['translate(-10%,-90%) rotate(-12deg)', 1], ['translate(-10%,-90%) rotate(12deg)', 0]], 260);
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
  const g = $('ghost'), h = night.serve.hand;
  if (!drag.moved) { drag.moved = true; g.innerHTML = h && h.item ? A.icon(R.itemOf(night, h.item).food, { stick: true, marks: 2, sauce: R.itemOf(night, h.item).sauce }) : em('cloche'); g.hidden = false; }
  g.style.transform = at(e.clientX, e.clientY, 'translate(-50%,-75%)');
}
$('app').addEventListener('pointerdown', e => {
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
    const sel = night.serve.hand.item ? '.plate[data-act]' : '.fig[data-act]', over = document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest(sel)).find(Boolean);
    if (over && +over.dataset.v !== undefined) press(over.dataset.act, over.dataset.v); else move('hold', null);
  }
  flush();
}
window.addEventListener('pointerup', e => { sound.wake(); lift(e); });
window.addEventListener('pointercancel', lift);
// keyboard "clicks" on buttons (detail 0); touches and the mouse were handled on pointerdown
$('app').addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b && e.detail === 0) { press(b.dataset.act, b.dataset.v); flush(); } });
$('tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) goTo(b.dataset.tab); });
/** Whoever plays on this screen goes to a station, or leaves theirs to a bot or to the phone that shares it. */
function sit(st) {
  if (night && !PHONE) R.hop(night, here, st, !!here && others() > 0 && party.who(here).length > 0);
  const was = !!here; here = st; if (night && was !== !!st) stage();
}
/** All of the screen for the stall when nobody plays on it, only on phones. */
function stage() { const crew = !PHONE && !here && others() > 0; if ($('app').classList.contains('crew-view') === crew) return; $('app').classList.toggle('crew-view', crew); if (night) { measure(); draw(); } }
function goTo(st) {
  if (!playing() || here === st) return;
  if (PHONE) return PHONE.seat(st);
  if (party && !party.room(st)) { sound.no(); return replay(document.querySelector(`[data-tab=${st}]`), 'no'); }
  sit(st); choice = st; sound.pick(); flush();
}
document.addEventListener('keydown', e => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k === 'm') return PHONE ? undefined : toggleMute();
  if (k === '?' || k === 'h') return paused ? closeHelp() : openHelp();
  if (k === 'escape') return paused ? closeHelp() : openHelp();
  if (!playing()) return;
  if (k >= '1' && k <= '4') return goTo(ST[k - 1]);
  const st = mine(), i = 'qwer'.indexOf(k), n = night;
  if (i >= 0 && i < 3 && st === 'prep') press('pick', R.FOODS[i]);
  if (i >= 0 && i < 3 && st === 'sauce') press('brush', R.SAUCES[i]);
  if (i >= 0 && i < n.grill.slots.length && st === 'grill') press('slot', i);
  if (i >= 0 && st === 'serve') { // Q W E R = the four plates, or the four customers while a plate is held
    const h = n.serve.hand, c = n.customers.find(c => (h && h.plate ? c.spot : c.plate) === i);
    if (c) press(h && h.plate ? 'person' : 'plate', c.ticket);
  }
  if (k === ' ' && (document.activeElement === document.body || !document.activeElement)) { // space = the station's main move
    e.preventDefault();
    // One button can't aim a knife or keep a brush down, so it is always neat: what earns a Perfect here is picking right the first time.
    if (st === 'prep' && n.prep.board) move('chop', n.prep.board.cuts.indexOf(false), true);
    if (st === 'sauce' && n.sauce.cur) for (let k = 0, c = n.sauce.cur, side = c.side; k < 2 && n.sauce.cur === c && c.side === side; k++) if (!move('dab', c.painted.findIndex(x => x !== n.sauce.brush), -1)) break; // two pieces a press, four presses a skewer
    if (st === 'serve' && !n.serve.hand && n.serve.tray.length) press('take', n.serve.tray[0]);
  }
  flush();
});

/* ---------- Start screen, how-to and result ---------- */
const LOGO = `<span role="img" aria-label="Skewer Crew">${A.pic('logo', 'wide')}</span>`;
// the four stations, once: on the start screen they are what you pick from, on the how-to card they remind you
const HOW = {
  prep: [() => A.icon('corn') + em('knife'), 'Cut on the lines'], grill: [() => em('flame') + A.icon('chicken', { stick: true, marks: 2 }), 'Flip it in time'],
  sauce: [() => em('brush') + em('sweet'), 'Brush both sides'], serve: [() => em('plate') + em('bunny-2'), 'Fill the plates'],
};
const ALL_GAMES = SOLO ? '' : '<a class="allg" href="../games/">‹ All games</a>'; // back to the game picker, quietly in the corner
/** The start card, the how-to card while the game waits, and on a phone the place to pick a station. */
const joinBox = $('join'); // the code for phones keeps its one place in the page and moves into the card
function drawHome(help) {
  const best = Math.min(3, +keep.get('best') || 0), crew = party || PHONE, phones = others(), me = PHONE ? here : help || (phones && !picked) ? here : choice;
  const picks = !help || !!PHONE || phones > 0, [name, pic, what] = TONIGHT[R.NIGHTS[nightNo() % R.NIGHTS.length].id];
  const card = k => {
    const on = k === me, there = crew ? crew.who(k) : [], full = picks && !on && crew && !crew.room(k);
    const inside = `<span class="pics">${HOW[k][0]()}</span><b>${STATION[k].name}</b>${there.length ? `<span class="who">${there.map(i => A.badge(i, there.length < 2)).join('')}</span>` : `<span class="t">${HOW[k][1]}</span>`}${YOU}`;
    return picks ? `<button class="step ${on ? 'on' : ''}" data-seat="${k}" aria-pressed="${on}"${full ? ' disabled' : ''}>${inside}</button>` : `<div class="step ${on ? 'on' : ''}">${inside}</div>`;
  };
  const play = PHONE && PHONE.screen === 'play'; // joined in the middle of a night: only a station to pick
  $('home').innerHTML = `${PHONE ? '' : ALL_GAMES}<div class="home ${help ? 'help' : ''}"><div class="head">${PHONE ? A.badge(PHONE.me) : `<div class="logo">${LOGO}</div>`}${help || PHONE ? '' : `<div class="tag"><b>Tonight: ${pic === 'corn' || pic === 'chicken' || pic === 'mushroom' ? A.icon(pic, { stick: true, marks: 2 }) : em(pic)} ${name}</b><br>${what}</div>`}${best && !help && !PHONE ? `<div class="best">Best night ${em('star').repeat(best)}</div>` : ''}</div>
    <div class="right"><h2>${help && !play ? 'How to play' : 'Pick your station'}</h2><div class="steps">${ST.map(card).join('')}</div>${help && !PHONE ? '<div class="sub">Food burns if it grills too long.<br>Good work lights the lanterns.</div>' : ''}
    ${play ? '' : `<button class="big" id="go">${help ? 'Keep cooking' : 'Open the stall'}</button>`}</div></div>`;
  if (joinBox) $('home').querySelector('.head').append(joinBox);
  $('home').hidden = false;
}
const nightNo = () => Math.max(0, Math.floor(+keep.get('nights')) || 0); // how many nights this stall has seen
$('home').addEventListener('click', e => {
  const s = e.target.closest('[data-seat]');
  if (s && PHONE) PHONE.seat(s.dataset.seat);
  else if (s) {
    const st = s.dataset.seat; sound.wake(); if (party && here !== st && !party.room(st)) return sound.no();
    choice = st; picked = true; sound.pick();
    if (paused) { sit(st); closeHelp(); } else drawHome(false);
    const again = $('home').querySelector(`[data-seat=${st}]`); if (again) again.focus({ preventScroll: true });
  } else if (e.target.closest('#go')) { if (PHONE) return PHONE.send(paused ? 'K' : 'O'); sound.wake(); if (paused) closeHelp(); else openUp(); }
});
/** Opens a night. With people on phones this screen only takes a station when somebody here picked one. */
function openUp() { openNight(others() && !picked ? null : party && here !== choice && !party.room(choice) ? ST.find(party.room) || null : choice); }
function openHelp() { if (PHONE) return PHONE.send('Z'); if (screenName !== 'play' || paused) return; paused = true; dropDrag(); drawHome(true); }
function closeHelp() { if (PHONE) return PHONE.send('K'); if (!paused) return; paused = false; $('home').hidden = true; }
function toggleMute() { muted = !muted; keep.set('mute', muted ? '1' : '0'); drawMute(); if (!muted) sound.wake(); sound.mute(); sound.pick(); }
function drawMute() { if (PHONE) return; $('mute').innerHTML = em(muted ? 'sound-off' : 'sound-on'); $('mute').setAttribute('aria-pressed', muted); }
if (!PHONE) { $('mute').addEventListener('click', toggleMute); $('help').addEventListener('click', () => { sound.wake(); openHelp(); }); }

let countTimer = 0, lastCard = null;
function showCard() {
  const n = night, stars = R.starsOf(n), goals = R.starGoals(n), full = n.len >= R.TUNE.night, played = ST.some(k => n.stats[k].you);
  screenName = 'card'; if (log) log.done();
  if (full && played && stars > (+keep.get('best') || 0)) keep.set('best', stars); // a short test night never counts as the best
  // The next thing to reach: the next star, or with all three this crew's best night so far (kept for each number of people)
  const crew = Math.max(1, others() + (here ? 1 : 0)), key = 'tips' + crew, was = +keep.get(key) || 0, record = full && played && n.tips > was; if (record) keep.set(key, n.tips);
  const next = !played ? '' : record && was ? `Best night yet! It was ${was}` : stars < 3 ? `Only ${goals[stars] - n.tips} more for the next star` : full && was ? `The best night is ${Math.max(was, n.tips)}` : '';
  keep.set('nights', nightNo() + 1); lastCard = { stars, tips: n.tips, next };
  const title = ['', 'A cosy night at the stall!', 'What a tasty night!', 'The best stall in the market!'][stars];
  $('card').innerHTML = `<div class="cardbox" role="dialog" aria-label="Night over"><h2>${title}</h2><div class="stars">${[1, 2, 3].map(i => `<div class="${i > stars ? 'off' : ''}">${em(i > stars ? 'star-off' : 'star')}<small>${i === 1 ? 'open!' : goals[i - 1] + ' tips'}</small></div>`).join('')}</div>
    <div class="total">${em('coin')}<span id="total">0</span> tips</div><div class="sub">${em('bunny-2')} ${n.served} happy customers${full ? '' : ' in a short night'}</div>${next ? `<div class="sub next">${next}</div>` : ''}
    <div class="rows">${ST.map(k => { const s = n.stats[k]; return `<div class="row ${s.you ? 'me' : ''}">${em(STATION[k].icon)}<span>${STATION[k].did(s.you + s.bot)}</span><span class="cnt">${party && party.credit(k) || (s.you ? YOU + s.you : em('robot'))}</span><i>${s.perfect ? em('sparkle') + s.perfect : ''}</i></div>`; }).join('')}</div>
    ${played ? `<div class="sub">${em('sparkle')} = perfect ones</div>` : ''}<button class="big" id="again">Play another night</button></div>${ALL_GAMES}`;
  $('card').hidden = false;
  choice = here || choice;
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
$('card').addEventListener('click', e => { if (e.target.closest('#again')) { if (PHONE) return PHONE.send('O'); sound.wake(); openUp(); } });

/* ---------- Running the night ---------- */
function openNight(station, saved) {
  clearInterval(countTimer);
  people.clear(); tokens.clear(); poses.clear(); seen.clear(); shown = null; restFor = null; restSince = 0; dropDrag();
  document.querySelectorAll('.cust,.tok,.coin,.plus').forEach(e => e.remove());
  here = saved ? ST.find(s => saved.crew[s] === 'you') || null : station;
  if (party) party.fresh();
  night = saved || R.newNight({ len: NIGHT_LENGTH, kind: nightNo(), stations: ST.filter(s => s === here || (party && party.who(s).length)), seed: (Date.now() ^ (Math.random() * 1e9)) >>> 0 });
  jarShown = night.tips; paused = false; screenName = 'play'; if (log) log.open();
  $('home').hidden = true; $('card').hidden = true; $('banner').classList.remove('on');
  $('app').classList.toggle('crew-view', !here && others() > 0);
  const [mx, my] = moonAt(R.rushAt(night) / night.len); $('rushMark').style.cssText = `left:${mx}%;top:${my}%`;
  measure(); draw(); tags();
}
function flush() { // show what just happened without waiting for the next frame: first the new picture, then the reactions on top
  if (!night) return;
  const list = night.events.splice(0); if (party && list.length) party.stir(list);
  if (night.phase === 'over') draw();
  else {
    const before = writes; drawPanel();
    if (writes === before || late) { drawTv(); drawTabs(); late = false; } else late = true;
  }
  list.forEach(react);
}
// One thing done often changes the panel, the stall and the buttons at once, and all of it in one picture is a long moment for a TV. So the panel,
// where your eyes and fingers are, comes first, and the stall and the buttons follow with the next picture: a sixtieth of a second later.
let late = false; // the stall is one picture behind
function draw() { if (night && screenName !== 'home') { drawTv(); if (night.phase !== 'over') { drawPanel(); drawTabs(); } } }
let last = 0, looping = false;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now; if (log) log.frame(now);
  if (night && !paused && screenName === 'play') {
    if (PHONE) R.drift(night, dt); else R.tick(night, dt); looping = true; flush(); looping = false;
  }
  const cooking = playing(), looks = cooking && heard('grill') ? night.grill.slots.map(R.slotLook) : [];
  if (party) party.tell();
  sound.grill(['smoke', 'right', 'raw'].find(k => looks.includes(k)) || null);
  sound.music(cooking ? 1 : screenName === 'card' ? 0.5 : 0); // softer on the result card, still while the game is paused
  if (log) log.worked(now);
  requestAnimationFrame(frame);
}
let sizeTimer = 0;
window.addEventListener('resize', () => { clearTimeout(sizeTimer); sizeTimer = setTimeout(() => { if (night) { measure(); draw(); } }, 60); });

// A read-only window for the tests, plus the pure rules so a night can be simulated.
window.__skewer = Object.freeze({
  get snapshot() { return night ? { time: night.t, length: night.len, tips: night.tips, served: night.served, stars: R.starsOf(night), phase: night.phase, station: mine(), paused, screen: screenName } : { time: 0, length: NIGHT_LENGTH, tips: 0, served: 0, stars: 0, phase: 'home', station: null, paused, screen: screenName }; },
  sound: Object.freeze({ state: sound.state }),
  late: () => log && night ? log.read() : null, // #late
  get night() { return night ? JSON.parse(JSON.stringify(night)) : null; }, rules: R,
  party: () => party, look: () => ({ here, picked, crew: $('app').classList.contains('crew-view') }),
  get next() { const st = night && mine(), spot = st && guideSpot(night, st); return spot && spot[0] || null; }, // what to press now, for the TV's ring (play/web/ths-remote.js)
});

/* ---------- Phones. What party.js may ask of this page, and what a phone page is told by the TV ---------- */
const desk = {
  R, A, ST, sound, get night() { return night; }, get here() { return here; }, get paused() { return paused; }, get card() { return lastCard; },
  get screen() { return paused ? 'pause' : screenName; },
  open() { if (screenName !== 'play') openUp(); }, pause: openHelp, go: closeHelp, flush,
  /** Somebody came, went or changed station. */
  crew() { if (!$('home').hidden) drawHome(paused); if (night && screenName === 'play') { stage(); tags(); drawTabs(); } },
};
/** On a phone: the TV's latest word. All of it has been checked by controller.html. */
if (PHONE) PHONE.buzz = buzz;
if (PHONE) PHONE.show = o => {
  const was = here, playingNow = o.screen === 'play' && !!o.night; here = o.seat || null; paused = o.screen === 'pause'; screenName = playingNow ? 'play' : o.screen === 'card' ? 'card' : 'home';
  if (o.night && (o.ack >= sent || performance.now() - sentAt > 900 || was !== here || !night)) { const kept = night ? night.events : []; night = R.fromView(o.night); night.events = kept; if (drag && (was !== here || paused)) dropDrag(); }
  if (o.screen === 'home') night = null;
  $('app').hidden = !playingNow; $('card').hidden = o.screen !== 'card';
  if (playingNow) { if ($('home').hidden === false || was !== here) { $('home').hidden = true; seen.clear(); shown = null; measure(); } flush(); }
  else if (o.screen === 'card') { $('home').hidden = true; ending(o); }
  else drawHome(paused);
};
/** A phone's last word of the night is about what its own player did. */
function ending(o) {
  const c = o.card, did = o.did || [];
  $('card').innerHTML = `<div class="cardbox" role="dialog" aria-label="Night over">${A.badge(o.me)}<h2>${did.length ? 'You made it happen!' : 'The stall is closed!'}</h2>
    <div class="rows">${did.map(([k, n, p]) => `<div class="row me">${em(STATION[k].icon)}<span>You ${STATION[k].did('').trim()}</span><span class="cnt">${n}</span><i>${p ? em('sparkle') + p : ''}</i></div>`).join('')}</div>
    <div class="total">${em('coin')}${c.tips}</div><div class="sub">tips for the whole crew</div><div class="sub">${em('star').repeat(c.stars)}</div>${c.next ? `<div class="sub next">${c.next}</div>` : ''}<button class="big" id="again">Play another night</button></div>`;
}

/* ---------- Boot. In the single-file copy a night in progress survives a new version of the page ---------- */
const state = () => ({ game: 'skewer-crew', night: night && screenName === 'play' ? JSON.parse(JSON.stringify(night)) : null, choice });
function start(data) {
  buildScene(); drawMute();
  if (PHONE) { requestAnimationFrame(t => { last = t; frame(t); }); return; }
  if (window.scParty && !flags.bots) party = window.scParty(desk);
  const d = data && typeof data === 'object' ? data : {};
  if (ST.includes(d.choice)) choice = d.choice;
  const saved = d.game === 'skewer-crew' ? R.revive(d.night) : null;
  if (saved) { openNight(null, saved); openHelp(); }     // come back paused, so nobody is caught out
  else if (flags.bots) openNight(null);
  else { night = null; screenName = 'home'; drawHome(false); }
  requestAnimationFrame(t => { last = t; frame(t); });
}
if (!PHONE) try { window.claude?.hot?.snapshot(state); } catch (_) { /* only there when hosted */ }
if (PHONE) start(); else if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
})();
