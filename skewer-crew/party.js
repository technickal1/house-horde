// Skewer Crew: phones as controllers, on the screen that everybody looks at. Each phone runs a station of its own; bots keep the rest.
// link.js carries the messages (the party kit's, the same in every game). The phone's side is controller.html with game.js.
//
// Phone to TV:  L <0-5> the look I had   S <station> my station   O open the stall, or another night   Z pause   K keep cooking   P t ping (link.js echoes)
//               D <number> <action> <what> ...  one of the actions in MOVES, as in rules.js. The number comes back as "ack", so the phone knows what the TV has seen.
// TV to phone:  JSON {v, screen, me: look, seat, crew: {station: [looks]}, open: [stations with room], ack, night: R.view of its station, card, did} when it changes,
//               and "H cheer", "H rush" or "H burnt" to buzz.
(() => {
'use strict';
const LINK_V = 1, ORDER = [1, 2, 3, 4, 5, 0]; // Blue is the player at the TV itself, so it goes to a phone last: six people in all
const ROOM = { prep: 2, grill: 2, sauce: 2, serve: 1 }; // two can share a board, a grill or a tray; whoever serves holds one thing at a time
const FOOD = '(chicken|corn|mushroom)', SAUCE = '(sweet|spicy|plain)', ID = '(\\d{1,5})';
const MOVES = Object.fromEntries(Object.entries({
  pick: ['prep', FOOD], chop: ['prep', '([0-2]) ([01])'], tapSlot: ['grill', '([0-2]) (\\d{1,2}(?:\\.\\d{1,2})?)'], brush: ['sauce', SAUCE], dab: ['sauce', '([0-3]) (-?\\d{1,7})'],
  take: ['serve', ID], place: ['serve', ID], hold: ['serve', '(\\d{1,5}|-)'], serve: ['serve', ID], wave: ['serve', ID],
}).map(([k, [st, what]]) => [k, { st, re: new RegExp(`^${what}$`) }]));
const HOME = /\.github\.io$|^localhost$|^127\./.test(location.hostname) || !!window.hhApp;
const SITE = HOME && /^https?:$/.test(location.protocol) && !/\.invalid$|appassets/.test(location.hostname) ? new URL('.', location.href).href : 'https://technickal1.github.io/house-horde/skewer-crew/';
const TV = /[?&]tv\b/.test(location.search), TOUCH = !TV && !window.thsApp && !window.hhApp && matchMedia('(pointer:coarse)').matches; // a phone or tablet that plays the game itself is no screen for others
const random = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => b.toString(16).padStart(2, '0')).join('');

window.scParty = desk => {
  const { R, ST } = desk, $ = id => document.getElementById(id), phones = new Map(), fakes = new Set(), code = String(1000 + crypto.getRandomValues(new Uint16Array(1))[0] % 9000);
  let host = null, hook = null, dirty = true, lookAt = 0;
  const all = () => [...phones.values()], sendTo = (n, t) => { if (fakes.has(n)) { if (hook) hook(n, t); } else if (host) host.send(n, t); };
  const who = st => all().filter(p => p.seat === st).map(p => p.look), seated = () => all().filter(p => p.seat).length;
  const room = st => who(st).length + (desk.here === st ? 1 : 0) < ROOM[st];
  const changed = () => { dirty = true; showJoin(); desk.crew(); };
  const playing = () => desk.night && desk.screen === 'play';

  /** Somebody takes a station, or none. A station they leave goes back to a bot, unless another person is still there. */
  function sit(p, to) {
    if (p.seat === to || (to && !room(to))) { p.told = ''; dirty = true; return; }
    const from = p.seat; p.seat = to;
    if (desk.night && desk.night.phase !== 'over') { if (from && !who(from).length && desk.here !== from) R.hop(desk.night, from, null); if (to) R.hop(desk.night, null, to); }
    changed();
  }
  function act(p, name, args) { // args: the texts out of the message, already matched against the action's pattern
    const n = desk.night, st = p.seat, was = { ...n.stats[st] }, a = args.map(x => /^-?[\d.]+$/.test(x) ? +x : x === '-' ? null : x);
    if (name === 'chop') a[1] = !!a[1];
    if (name === 'dab') a[1] += p.n * 1e7; // everybody's strokes have numbers of their own
    if (name === 'tapSlot') { // what counts is what the player saw: the message took a moment to get here
      const s = n.grill.slots[a[0]], saw = a.pop(); if (s && !s.burnt && Math.abs(saw - s.cook) < 0.5) s.cook = saw;
    }
    R[name](n, ...a);
    const d = p.did[st] ||= [0, 0]; d[0] += n.stats[st].you - was.you; d[1] += n.stats[st].perfect - was.perfect;
  }
  const free = () => ORDER.find(i => !all().some(p => p.look === i) && !(i === 0 && desk.here)) ?? null;
  const link = {
    open(n) { if (phones.has(n)) link.gone(n); phones.set(n, { n, look: free(), seat: null, ack: 0, told: '', toldAt: 0, did: {} }); changed(); },
    gone(n) { const p = phones.get(n); if (!p) return; if (p.seat) sit(p, null); phones.delete(n); for (const q of all()) q.look ??= free(); changed(); }, // (whoever was waiting for a place gets it)
    heard(n, t) {
      const p = phones.get(n); if (!p || p.look === null || typeof t !== 'string' || t.length > 48) return; let m;
      if ((m = /^D (\d{1,7}) (\w{2,8}) (\S.*)$/.exec(t))) {
        p.ack = +m[1]; dirty = true; const move = Object.hasOwn(MOVES, m[2]) && MOVES[m[2]], args = move && move.re.exec(m[3]);
        if (args && playing() && p.seat === move.st) act(p, m[2], args.slice(1));
      } else if ((m = /^S (prep|grill|sauce|serve)$/.exec(t))) sit(p, m[1]);
      else if ((m = /^L ([0-5])$/.exec(t))) { if (!all().some(q => q !== p && q.look === +m[1]) && !(m[1] === '0' && desk.here)) { p.look = +m[1]; changed(); } }
      else if (!p.seat) return;
      else if (t === 'O') { if (desk.screen === 'home' || desk.screen === 'card') { desk.open(); dirty = true; } }
      else if (t === 'Z') { if (playing()) { desk.pause(); dirty = true; } }
      else if (t === 'K') { if (desk.paused) { desk.go(); dirty = true; } }
    },
  };
  /** What each phone should show. Most of the time nothing has changed, so it is worked out only after something happened, and once a second for the clocks. */
  function tell() {
    if (!phones.size) return; const now = performance.now(); if (now - lookAt < (dirty ? 45 : 1000)) return; lookAt = now; dirty = false;
    const screen = desk.screen, crew = Object.fromEntries(ST.map(s => [s, who(s)])), open = ST.filter(room);
    for (const p of phones.values()) {
      const o = { v: LINK_V, screen: p.look === null ? 'full' : screen, me: p.look, seat: p.seat, crew, open, ack: p.ack, night: null, card: null, did: null };
      if (screen === 'play' && p.seat) o.night = R.view(desk.night, p.seat);
      if (screen === 'card') { o.card = desk.card; o.did = ST.filter(s => p.did[s] && p.did[s][0]).map(s => [s, ...p.did[s]]); }
      const key = R.viewKey(o); if (key === p.told && !(o.night && now - p.toldAt > 950)) continue;
      p.told = key; p.toldAt = now; sendTo(p.n, JSON.stringify(o));
    }
  }
  function stir(events) { // the page has just shown these
    dirty = true;
    for (const { e } of events) if (e === 'cheer' || e === 'rush' || e === 'burnt') for (const p of phones.values()) if (p.seat && (e !== 'burnt' || p.seat === 'grill')) sendTo(p.n, 'H ' + e);
  }

  // The code to scan. The website pairs phones over the internet, so with none there is nothing to join; the store apps don't need it.
  function showJoin() {
    const el = $('join'); if (!el) return;
    if (window.hhQr && !el.dataset.code) { const q = window.hhQr(SITE + 'controller.html#' + (window.hhTicket || code)), g = $('joinQr'); g.setAttribute('viewBox', `0 0 ${q.s} ${q.s}`); g.firstElementChild.setAttribute('d', q.d); el.dataset.code = $('joinCode').textContent = code; }
    el.hidden = !(host || location.hash.includes('join')) || (!navigator.onLine && !window.thsApp && !phones.size);
    $('joinWho').textContent = phones.size ? `${phones.size} ${phones.size > 1 ? 'phones are' : 'phone is'} in` : 'Scan, or type the code';
  }
  addEventListener('online', showJoin); addEventListener('offline', showJoin); showJoin();
  const secret = () => { let v = null; try { v = localStorage.getItem('sc-secret'); if (!v) localStorage.setItem('sc-secret', v = random(20)); } catch (_) { /* not available here */ } return v || random(20); };
  if (HOME && window.hhHost && window.RTCPeerConnection && crypto.subtle && !TOUCH) window.hhHost({ code, secret: secret(), name: 'Skewer Crew', address: () => { try { const a = window.hhApp; return a && a.address ? String(a.address()) : ''; } catch (_) { return ''; } }, ...link }).then(h => { host = h; showJoin(); }).catch(() => {});

  return {
    who, room, seated, tell, stir, phones,
    /** A new night: nobody has done anything yet. */
    fresh() { for (const p of phones.values()) p.did = {}; dirty = true; },
    /** Who did how much at a station, for the result card; empty when no phone did any. */
    credit(st) {
      const by = all().filter(p => p.did[st] && p.did[st][0]); if (!by.length) return '';
      const rest = desk.night.stats[st].you - by.reduce((t, p) => t + p.did[st][0], 0);
      return by.map(p => `<span class="by">${desk.A.badge(p.look, false)}${p.did[st][0]}</span>`).join('') + (rest > 0 ? `<span class="you-tag">YOU</span>${rest}` : '');
    },
    // for the tests: phones that aren't there
    test: { open: n => { fakes.add(n); link.open(n); }, say: link.heard, gone: link.gone, set hook(f) { hook = f; } },
  };
};
})();
