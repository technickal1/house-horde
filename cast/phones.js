// Seats the phones and passes what they do to the game, on a Cast TV. A copy of the TV app's Phones.java in plain
// JavaScript, so a phone sees the same thing either way. There is no remote here: Cast gives the page none.
//
// Messages from a phone: "V version", "J id" connect, "I" join, "F member" play as, "K key 1|0" press or release,
// "T key" tap, "M" open the menu, "C kind arg step" use the TV's card (hhTap in tv.js), "D name" the device,
// "N who what value" change yourself or the pet, "A x" aim, "P n" ping, "Q n" ping through the game, "R ms 1|0".
// To a phone: "P n", "Q n", "H amount" when its house is hit, "B art" the helpers' pictures, "G" new game, and the state.
'use strict';
window.hhCastPhones = (game, code, url) => {
  const LANES = 6, TAP_MS = 80, AIM_EVERY_MS = 16, KEEP_LANE_MS = 5 * 60000, IDLE_MS = 3 * 60000, PICKING_MS = 90000;
  const BADGES = ['🐸', '🦊', '🐙', '🦄', '🐝', '🐢', '🦉', '🐳', '🍕', '🚀', '🌵', '⚡', '🎸', '🍉', '🧊', '🎈'];
  const seats = new Map(), aims = new Map();
  let state = {}, added = 0, aimDue = false, joins = 0, lookTimer = 0;
  const now = () => Date.now();
  const w = () => game(); // the game's window; it changes when someone switches games
  const lanes = () => state.lanes || [];
  const players = () => state.players ?? lanes().length;
  const most = () => Math.max(1, Math.min(LANES, state.max || 4));
  const botLane = () => lanes().findIndex(l => l && l.bot) + 1;
  const isKey = k => /^Arrow(Left|Right|Up|Down)$|^Enter$/.test(k);
  const number = s => /^\d{1,5}$/.test(s) ? +s : -1;
  const call = (name, ...a) => { try { const g = w(); if (g && typeof g[name] === 'function') return g[name](...a); } catch (e) { console.log(name + ': ' + e.message); } };

  const holding = s => s.phone || now() - s.leftAt < KEEP_LANE_MS;
  const inUse = (lane, but) => [...seats.values()].some(s => s !== but && s.lane === lane && s.phone && s.playing);
  const taken = (lane, but) => inUse(lane, but) || [...seats.values()].some(s => s !== but && s.lane === lane && holding(s));
  const spare = s => { for (let l = 1; l <= players(); l++) if (l !== botLane() && !taken(l, s)) return l; return 0; };
  function free(s) {
    const n = players(), bot = botLane(), sp = spare(s);
    if (sp) return sp;
    if (!state.join) return 0;
    for (let l = n + 1; l <= most(); l++) if (!taken(l, s)) return l;
    for (let l = 1; l <= most(); l++) if (l !== bot && !inUse(l, s)) return l;
    return bot && !inUse(bot, s) ? bot : 0;
  }
  const press = (lane, key, down) => { if (lane === 0 && !state.menu) return; call('onRemoteKey', Math.max(1, lane), key, down); };
  function key(s, k, down) {
    if (s.held.includes(k) === down) return;
    if (down) s.held.push(k); else s.held.splice(s.held.indexOf(k), 1);
    press(s.lane, k, down);
  }
  const tap = (s, k) => { if (s.held.includes(k)) return; key(s, k, true); setTimeout(() => key(s, k, false), TAP_MS); };
  const release = s => { for (const k of [...s.held]) key(s, k, false); };
  const leave = s => { release(s); s.lane = 0; s.playing = false; };
  const vacate = (lane, but) => { for (const s of seats.values()) if (s !== but && (!s.phone || !s.playing) && s.lane === lane) leave(s); };
  function sit(s, lane) {
    release(s); vacate(lane, s);
    s.lane = lane; s.playing = lane > 0; s.usedAt = now();
    added = Math.max(added, lane); joins++;
    if (lane > 0) call('hhJoin', lane);
  }
  function enter(s) {
    s.usedAt = now();
    if (s.playing && s.lane > 0) return;
    sit(s, s.lane > 0 && s.lane <= players() && !inUse(s.lane, s) ? s.lane : free(s));
    tell(); lookSoon();
  }
  const use = s => { if (s.lane > 0) enter(s); };
  const badgeTaken = (b, but) => [...seats.values()].some(s => s !== but && s.phone && s.badge === b);
  const badge = but => BADGES.find(b => !badgeTaken(b, but)) || BADGES[0];

  function aim(s, v) {
    if (!s.lane) return;
    const x = parseFloat(v);
    if (!Number.isFinite(x)) return;
    aims.set(s.lane, Math.max(-1, Math.min(1, x)));
    if (aimDue) return;
    aimDue = true;
    setTimeout(() => { aimDue = false; for (const [l, a] of aims) call('onRemoteAim', l, a); aims.clear(); }, AIM_EVERY_MS);
  }

  function join(phone, id) {
    if (!lanes().length) return void setTimeout(() => join(phone, id), 300); // the game is still loading
    phone.id = id;
    let s = seats.get(id);
    if (!s) seats.set(id, s = { phone: null, badge: '', device: 'Phone', cameAt: 0, lane: 0, playing: false, usedAt: 0, leftAt: 0, held: [] });
    if (s.phone && s.phone !== phone) s.phone.close();
    release(s);
    s.phone = phone; s.cameAt = now();
    if (!s.badge || badgeTaken(s.badge, s)) s.badge = badge(s);
    if (now() - s.leftAt > KEEP_LANE_MS || s.lane > players() || taken(s.lane, s)) leave(s);
    const art = call('hhArt');
    if (typeof art === 'string' && art.length < 60000) phone.send('B ' + art);
    tell(); lookSoon();
  }

  function handle(phone, text) {
    const part = text.split(' '), v = part[1] || '';
    if (part[0] === 'V') { phone.version = v; return; } // the website's controller is always the newest page
    if (part[0] === 'J') { if (/^[a-z0-9]{6,24}$/.test(v)) join(phone, v); return; }
    const s = seats.get(phone.id);
    if (!s || s.phone !== phone) return;
    switch (part[0]) {
      case 'Q': phone.send(text); break;
      case 'D': s.device = text.slice(1).replace(/[^\p{L}\p{N} .+_()-]/gu, '').trim().slice(0, 18).trim() || 'Phone'; tell(); lookSoon(); break;
      case 'I': enter(s); lookSoon(); tell(); break;
      case 'F': { const m = number(v); enter(s); if (s.lane > 0 && m >= 0 && m < LANES) call('hhSit', s.lane - 1, m); lookSoon(); break; }
      case 'K': if (part.length !== 3 || !isKey(v)) break; if (part[2] === '1') use(s); key(s, v, part[2] === '1'); break;
      case 'T': if (!isKey(v)) break; use(s); tap(s, v); break;
      case 'M': call('hhTap', s.lane, 'menu'); lookSoon(); break;
      case 'C':
        if (/^C (row|alt|go|shop|pick) [a-z0-9]{1,8} -?1$/.test(text)) { if (v === 'shop' || v === 'pick') use(s); call('hhTap', s.lane, v, part[2], +part[3]); lookSoon(); }
        break;
      case 'N': {
        const n = text.split(' '), name = [n[0], n[1], n[2], n.slice(3).join(' ')];
        if (n.length >= 4 && /^[0-5p]$/.test(name[1]) && /^(name|face|color|pattern|helper|hname)$/.test(name[2]) && name[3].length <= 24) {
          const me = lanes()[s.lane - 1];
          if (name[1] !== 'p' && (!me || (me.member ?? -1) !== number(name[1]))) break; // each phone changes only its own player
          call('hhName', name[1], name[2], name[3]); lookSoon();
        }
        break;
      }
      case 'A': use(s); aim(s, v); break;
    }
  }

  function devices() {
    const all = [];
    for (const s of seats.values()) {
      if (!s.phone) continue;
      const on = s.playing && s.lane > 0;
      if (!on && now() - s.cameAt > PICKING_MS) continue;
      all.push({ badge: s.badge, device: s.device, lane: on ? s.lane : 0 });
    }
    return all;
  }
  const connected = () => [...seats.values()].filter(s => s.phone).length;
  const steered = () => [...seats.values()].filter(s => s.phone && s.playing && s.lane > 0).map(s => s.lane);

  function settle(s) {
    if (s.lane > players()) leave(s);
    if (!s.phone || !s.playing) return;
    const l = lanes()[s.lane - 1];
    if (!l || !l.auto && !l.bot) return;
    if (now() - s.usedAt < IDLE_MS) call('hhJoin', s.lane); else s.playing = false;
  }
  function tell() {
    for (const s of seats.values()) {
      if (!s.phone) continue;
      const busy = [], phones = [];
      for (let l = 1; l <= LANES; l++) if (inUse(l, s)) busy.push(l);
      for (const o of seats.values()) if (o !== s && o.phone && o.playing) phones.push(o.lane);
      s.phone.send(JSON.stringify({ ...state, lane: s.lane, busy, phones, room: free(s) > 0, badge: s.badge, device: s.device }));
    }
  }
  // Asks the game (tv.js) what is on screen, and gives it the address to show.
  function look() {
    clearTimeout(lookTimer);
    lookTimer = setTimeout(look, connected() ? 250 : 1500);
    const asked = joins, text = call('hhPhones', url, connected(), steered(), code, devices());
    if (typeof text !== 'string' || asked !== joins) return;
    let next; try { next = JSON.parse(text); } catch { return; }
    added = 0;
    if (JSON.stringify(next) === JSON.stringify(state)) return;
    state = next;
    if (lanes().length) for (const s of seats.values()) settle(s);
    tell();
  }
  const lookSoon = () => { clearTimeout(lookTimer); lookTimer = setTimeout(look, 40); };
  look();

  return {
    // what link.js reports
    open(phone) { /* nothing until it says J */ },
    heard(phone, text) { if (text.startsWith('P ')) phone.send(text); else handle(phone, text); },
    gone(phone) {
      const s = seats.get(phone.id);
      if (!s || s.phone !== phone) return;
      release(s); s.phone = null; s.leftAt = now();
      tell(); lookSoon();
    },
    // what tv.js calls through window.hhApp
    hit(lane, amount) { for (const s of seats.values()) if (s.phone && s.playing && s.lane === lane) s.phone.send('H ' + amount); },
    newGame() {
      for (const s of seats.values()) { release(s); if (s.phone) s.phone.send('G'); }
      seats.clear(); lookSoon();
    },
  };
};
