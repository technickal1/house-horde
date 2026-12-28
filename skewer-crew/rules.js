// Skewer Crew: the stall's rules, with no drawing or sound, so the page, the tests and the balance bots all share them.
//
// Everything works on one plain JSON object, the "night". The page calls tick(night, seconds) and the small actions
// (pick, chop, drop, tapSlot, brush, dab, take, place, hold, serve, wave). Things worth showing or hearing are pushed to
// night.events, and the page empties that list. Later a TV can hold the night while phones send the same actions.
//
// Food moves along four stations: prep -> grill -> sauce -> serve. Nobody leaves and a night can't be lost.
// Food left too long on a grill that a person runs burns; it is tossed and made again. Bots and the helper never burn anything.
// A station nobody plays has a bot. A station somebody plays gets a quiet helper when its work has been waiting for a while,
// so a slow or resting player never makes the night go worse than the bots would.
// Phones: 'you' in crew means "a person", whoever it is. Every person's action goes through the same functions, and view()
// cuts out the little a phone needs to show one station.
(function (root) {
  'use strict';
  const STATIONS = ['prep', 'grill', 'sauce', 'serve'];
  const FOODS = ['chicken', 'corn', 'mushroom'];
  const SAUCES = ['sweet', 'spicy', 'plain']; // plain is a pinch of salt
  const CUTS = 3, PIECES = 4, SPOTS = 4;

  // Every number that shapes the feel of a night lives here.
  const TUNE = {
    night: 180,            // seconds
    rushPart: 1 / 6,       // the last sixth of the night is the lantern rush (30 s): more customers, tips doubled
    lastCallPart: 1 / 30,  // no new customers this close to the end
    closingMax: 20,        // after the moon sets, open orders are finished for at most this long (a third of a short night)
    gap: 7, gapRush: 4, // seconds between customers when the stall is as busy as it should be
    openMost: 8,           // nobody new walks up while this many skewers are still to be made
    crewBig: 0.15,         // several people get more orders of three (this much more often for each further person)
    calmPart: 1 / 3,       // the first third of the night is calm: orders of one or two, and customers one at a time...
    calmMost: 4,           // ...with at most this many skewers still to be made
    travel: 0.8,           // seconds along the counter between stations
    // The grill, seconds per side: raw for `cook`, then just right for `right`, then it smokes for `smoke`, and after that it is burnt.
    // It can be turned or taken off at any time between raw and burnt; doing both in the `middle` seconds of just right is a perfect.
    cook: 1.5, right: 3, middle: 1.6, smoke: 2.2,
    thirdPlace: 3,         // with this many people the grill gets a third place, or everybody would wait for it
    steam: 2.8,            // a full plate steams this long; handing it over while it steams is a perfect
    smile: [22, 42],       // waiting seconds until the smile drops a step
    smilePerItem: 5,       // bigger orders wait a little more patiently
    waveBack: 3,           // a wave gives this many seconds of smile back
    base: 4, smileMult: [1, 1.5, 2], perfect: { prep: 3, grill: 5, sauce: 3 }, perfectServe: 2, rushMult: 2, // a perfect at the grill takes two good moments
    // The three lanterns: every skewer a person finishes adds 1 and a perfect 2 more, whoever did it and wherever. `lamp` points light one lantern (`lampMore` more
    // for each further person). With all three lit everybody in the line cheers: smiles are new again and each customer tips `cheer`. Then the lanterns start over.
    lamp: 10, lampMore: 6, cheer: 5,
    special: 2,            // the food or sauce of the night tips this much more, and half of all orders have it
    // Tips for 2 and 3 stars, on a full night and on the 40-second test night; lengths in between are in between.
    stars: { 180: [650, 1050], 40: [260, 360] },
    starsMore: [0.07, 0.25], // the goals for 2 and 3 stars grow by this part for each further station with a person
    // what a bot needs before each move, in seconds
    bot: { pick: 0.95, chop: 0.72, drop: 0.7, flip: 1.3, off: 0.7, brush: 0.9, dab: 0.31, place: 1.5, serve: 1.6 },
    closingHurry: 1.5,     // bots hurry a little at closing time...
    hustle: 0.08,          // ...and speed up this much per waiting item beyond two
    forYou: 2.6,           // ...and work this much faster while a playing player has nothing to do, so the next job comes soon
    // When the helper steps in, in seconds (at once, or after `freeMore`, while a person further down the counter has nothing to do): nothing done at all for `still` (at a grill the player has already used: `rest`, or `still` once something has burnt); or `slow` seconds behind (a finished item is `worth` some); or a skewer that
    // waits to be turned, a free place on the grill, a full plate or a skewer at the pass that has waited this long.
    help: { still: 4.5, slow: { prep: 5, grill: 9, sauce: 5 }, rest: 9, item: 2.9, worth: { prep: 3.8, grill: 6.5, sauce: 3.8 }, turn: 2.6, free: 3, freeMore: 1.5, plate: 2.8, tray: 3.6, pace: 1.25, beside: 2 }, // pace, beside: a helper makes up for the seconds it waited
  };

  // What is different tonight. The nights take turns, so the next one is always another one.
  const NIGHTS = [
    { id: 'corn', food: 'corn' }, { id: 'sweet', sauce: 'sweet' }, { id: 'big', big: 0.3 }, { id: 'chicken', food: 'chicken' },
    { id: 'spicy', sauce: 'spicy' }, { id: 'rush', rush: 1.5 }, { id: 'mushroom', food: 'mushroom' }, { id: 'plain', sauce: 'plain' },
  ];
  const tonight = n => NIGHTS[n.kind] || {};

  const stat = () => ({ you: 0, bot: 0, perfect: 0 });
  const each = f => ({ prep: f(), grill: f(), sauce: f(), serve: f() });

  function newNight(opt = {}) {
    const n = {
      v: 4, phase: 'open', t: 0, len: opt.len || TUNE.night, kind: Number.isInteger(opt.kind) ? opt.kind % NIGHTS.length : -1, glow: 0, cheers: 0, manned: 0, rush: false, rng: (opt.seed || 1) >>> 0,
      crew: each(() => 'bot'), tips: 0, served: 0, burnt: 0, nextTicket: 1, nextItem: 1, arriveIn: 1.2, hats: 0,
      customers: [], items: [],
      prep: { todo: [], board: null, missed: false },
      grill: { queue: [], slots: [null, null], free: 0, mine: 0, used: false }, // mine = the place a player touched last, used = they have touched it since they came
      sauce: { queue: [], brush: null, cur: null },
      serve: { tray: [], hand: null },
      bots: each(() => ({ key: '', wait: 0 })),
      still: each(() => 0), slow: each(() => 0), helping: each(() => 0), help: { prep: null, sauce: null },
      stats: each(stat), events: [],
    };
    const seats = opt.stations || (opt.station ? [opt.station] : []);
    for (const s of seats) n.crew[s] = 'you';
    // One customer to begin with. The crew has already started on the order, so the player's station has something to do from the first second.
    arrive(n, 2);
    const [a, b] = n.items, st = seats[0] || 'grill', before = { grill: 'prep', sauce: 'grill', serve: 'sauce' }[st];
    const put = (it, at) => {
      if (!at || at === 'prep') return;
      n.prep.todo.splice(n.prep.todo.indexOf(it.id), 1);
      if (at === 'grill') { it.at = 'slot'; n.grill.slots[0] = onGrill(it.id, 'bot'); }
      else if (at === 'sauce') { it.at = 'sauce'; n.sauce.queue.push(it.id); nextSkewer(n); }
      else { it.at = 'pass'; n.serve.tray.push(it.id); }
    };
    if (seats.length < 2) { put(a, st); put(b, before); }
    else { // several people: a second customer is here too, and every person has something in front of them
      arrive(n, 2); const its = n.items.slice(); for (const s of STATIONS.slice().reverse()) if (seats.includes(s)) put(its.shift(), s);
    }
    n.events = [];
    return n;
  }

  // --- small helpers ---
  function rand(n) { // repeatable random numbers, so a night can be saved and restored
    n.rng = (n.rng + 0x6D2B79F5) >>> 0;
    let t = n.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pickOne = (n, list) => list[Math.floor(rand(n) * list.length)];
  const tell = (n, e, more) => { n.events.push(Object.assign({ e }, more)); if (n.events.length > 300) n.events.shift(); };
  const itemOf = (n, id) => n.items.find(i => i.id === id);
  const ticketItems = (n, ticket) => n.items.filter(i => i.ticket === ticket);
  const customerOf = (n, ticket) => n.customers.find(c => c.ticket === ticket);
  const isOver = n => n.phase === 'over';
  const unmade = n => n.items.filter(i => !['plate', 'pass', 'to-serve'].includes(i.at)).length;
  // a player did something here: the helper steps back at once
  const onGrill = (item, who) => ({ item, side: 0, cook: 0, perfect: false, burnt: false, mate: who !== 'you' }); // mate = a bot or the helper looks after this one
  function acted(n, st, who) { if (who === 'you') { if (st === 'grill') n.grill.used = true; n.still[st] = 0; if (n.crew[st] === 'you') { n.bots[st].key = ''; if (!n.help[st]) n.helping[st] = 0; } } }

  function smileOf(c) { // 2 big smile, 1 small smile, 0 flat
    const extra = (c.size - 1) * TUNE.smilePerItem;
    return c.wait < TUNE.smile[0] + extra ? 2 : c.wait < TUNE.smile[1] + extra ? 1 : 0;
  }
  function slotLook(s) { // what a grill slot is doing
    if (!s) return 'free';
    if (s.burnt) return 'burnt';
    return s.cook < TUNE.cook ? 'raw' : s.cook <= TUNE.cook + TUNE.right ? 'right' : 'smoke';
  }
  const MIDDLE = TUNE.cook + (TUNE.right - TUNE.middle) / 2; // where the middle of just right begins
  const inMiddle = s => s.cook >= MIDDLE && s.cook <= MIDDLE + TUNE.middle;
  // Has the player stopped? Then the helper works the station. At the grill it waits longer, so that a player who only watches really is in charge of the food.
  const resting = (n, st) => n.still[st] >= (st === 'grill' && n.grill.used && !n.grill.slots.some(s => s && s.burnt) ? TUNE.help.rest : TUNE.help.still);
  const safe = (n, s) => n.crew.grill !== 'you' || s.mate || !n.grill.used || resting(n, 'grill'); // whoever else has this skewer in hand gets to it in time
  const people = n => STATIONS.filter(st => n.crew[st] === 'you').length;
  function starGoals(n) { // tips for 1, 2 and 3 stars tonight; a crew of people aims higher than one person with bots
    const k = Math.min(1, Math.max(0, (n.len - 40) / 140)), more = Math.max(0, (n.t > 1 ? n.manned / n.t : 1) - 1);
    return [0, 1, 2].map(i => i ? Math.round((TUNE.stars[40][i - 1] + k * (TUNE.stars[180][i - 1] - TUNE.stars[40][i - 1])) * (1 + TUNE.starsMore[i - 1] * more) / 5) * 5 : 0);
  }
  const starsOf = n => { const g = starGoals(n); return n.tips >= g[2] ? 3 : n.tips >= g[1] ? 2 : 1; };

  // --- customers ---
  function arrive(n, size) {
    const ticket = n.nextTicket++, r = rand(n);
    const idle = !n.prep.todo.length; // an empty chopping board brings a hungrier customer
    const calm = n.t < n.len * TUNE.calmPart, night = tonight(n);
    size = size || (calm ? (r < (idle ? 0 : 0.3) ? 1 : 2) : r < (idle ? 0 : 0.12) ? 1 : r < (idle ? 0.5 : 0.8) - (night.big || 0) - TUNE.crewBig * Math.max(0, people(n) - 1) ? 2 : 3);
    const spots = n.customers.map(c => c.spot), plates = n.customers.map(c => c.plate), all = [...Array(SPOTS).keys()];
    const spot = all.find(i => !spots.includes(i));
    // the plate usually stands somewhere else than straight under its customer, so there is something to match
    const left = all.filter(i => !plates.includes(i)), other = left.filter(i => i !== spot);
    const plate = pickOne(n, other.length ? other : left);
    n.customers.push({ ticket, size, spot, hat: n.hats++, wait: 0, plate, ready: null, missed: false, waves: 0 });
    for (let i = 0; i < size; i++) {
      const it = { id: n.nextItem++, ticket, food: night.food && rand(n) < 0.25 ? night.food : pickOne(n, FOODS), sauce: night.sauce && rand(n) < 0.25 ? night.sauce : pickOne(n, SAUCES), at: 'todo', left: 0, wait: 0, perf: 0 };
      n.items.push(it); n.prep.todo.push(it.id);
    }
    tell(n, 'arrive', { ticket, spot });
  }

  // --- passing food along the counter ---
  function pass(n, it, to, who, from, perfect) {
    it.at = 'to-' + to; it.left = TUNE.travel;
    n.stats[from][who]++;
    // Each finished item pays back some seconds: a player who keeps up stays at zero, a slow one keeps the helper beside them.
    if (who === 'you') n.slow[from] = Math.max(0, Math.min(n.slow[from], TUNE.help.slow[from] * 2) - TUNE.help.worth[from]);
    if (who === 'you') shine(n, perfect ? 3 : 1);
    if (perfect) { it.perf += TUNE.perfect[from]; n.stats[from].perfect++; tell(n, 'perfect', { st: from, item: it.id }); }
    tell(n, 'pass', { st: from, to, item: it.id, who });
  }
  function land(n, it) {
    const to = it.at.slice(3); it.wait = 0;
    if (to === 'grill') { it.at = 'grill'; n.grill.queue[it.again ? 'unshift' : 'push'](it.id); }
    else if (to === 'sauce') { it.at = 'sauce'; n.sauce.queue.push(it.id); nextSkewer(n); }
    else { it.at = 'pass'; n.serve.tray.push(it.id); tell(n, 'pass-in', { item: it.id }); }
  }
  // --- the lanterns everybody lights together ---
  const lampSize = n => TUNE.lamp + TUNE.lampMore * Math.max(0, people(n) - 1);
  const lamps = n => Math.min(3, n.glow); // how many are lit, with the part of the next one behind the dot
  function shine(n, points) {
    if (n.glow >= 3) return;
    const was = Math.floor(n.glow + 1e-9); n.glow = Math.min(3, n.glow + points / lampSize(n));
    const lit = Math.floor(n.glow + 1e-9); if (lit > was) tell(n, 'lamp', { lit });
    if (lit < 3) return;
    n.cheers++; n.glow = 0; let tip = 0;
    for (const c of n.customers) { c.wait = 0; c.waves = Math.max(c.waves, 1); tip += TUNE.cheer * (n.rush ? TUNE.rushMult : 1); }
    n.tips += tip; tell(n, 'cheer', { tip });
  }
  const fresh = () => Array(PIECES).fill(null);
  function nextSkewer(n) {
    const s = n.sauce;
    if (!s.cur && s.queue.length) s.cur = { item: s.queue.shift(), side: 0, painted: fresh(), stroke: null, oneStroke: true, missed: false };
  }

  // --- PREP: pick the food the next item needs, then three cuts ---
  function pick(n, food, who = 'you') {
    if (isOver(n) || n.prep.board || !n.prep.todo.length) return false;
    acted(n, 'prep', who);
    const it = itemOf(n, n.prep.todo[0]);
    if (it.food !== food) { n.prep.missed = true; tell(n, 'wrongFood', { food, who }); return false; }
    n.prep.todo.shift();
    it.at = 'board';
    n.prep.board = { item: it.id, cuts: Array(CUTS).fill(false), neat: 0, missed: n.prep.missed };
    n.prep.missed = false;
    tell(n, 'pick', { food, who });
    return true;
  }
  // cut = which dotted line (0..2), neat = the knife landed close to it
  function chop(n, cut, neat, who = 'you') {
    const b = n.prep.board;
    if (isOver(n) || !b) return false;
    acted(n, 'prep', who);
    if (b.cuts[cut] !== false) cut = b.cuts.indexOf(false);
    b.cuts[cut] = true;
    if (neat) b.neat++;
    tell(n, 'chop', { cut, neat, who });
    if (b.cuts.every(Boolean)) {
      n.prep.board = null;
      pass(n, itemOf(n, b.item), 'grill', who, 'prep', who === 'you' && b.neat === CUTS && !b.missed);
    }
    return true;
  }

  // --- GRILL: put it on, turn it over while it is just right, take it off while it is just right. Too long and it burns. ---
  function drop(n, itemId, slot, who = 'you') {
    const g = n.grill;
    if (isOver(n) || !g.queue.length) return false;
    if (slot == null) slot = g.slots.indexOf(null);
    if (slot < 0 || g.slots[slot]) return false;
    const at = itemId == null ? 0 : g.queue.indexOf(itemId);
    if (at < 0) return false;
    acted(n, 'grill', who);
    const id = g.queue.splice(at, 1)[0];
    itemOf(n, id).at = 'slot'; g.free = 0; if (who === 'you') g.mine = slot;
    g.slots[slot] = onGrill(id, who);
    tell(n, 'drop', { slot, item: id, who });
    return true;
  }
  function tapSlot(n, slot, who = 'you') {
    const g = n.grill, s = g.slots[slot];
    if (isOver(n)) return false;
    if (!s) return drop(n, null, slot, who);
    const look = slotLook(s);
    acted(n, 'grill', who); if (who === 'you') g.mine = slot;
    if (look === 'burnt') { // into the bin; the same order is chopped again, and is first in line at the board and at the grill
      const it = itemOf(n, s.item);
      g.slots[slot] = null; g.free = 0;
      Object.assign(it, { at: 'todo', wait: 0, perf: 0, again: true }); n.prep.todo.unshift(it.id);
      tell(n, 'toss', { slot, food: it.food, who });
      return true;
    }
    if (look === 'raw') { tell(n, 'early', { slot, who }); return false; }
    s.mate = who !== 'you';
    if (s.side === 0) {
      s.perfect = who === 'you' && inMiddle(s);
      s.side = 1; s.cook = 0;
      tell(n, 'flip', { slot, perfect: s.perfect, who });
    } else {
      g.slots[slot] = null; g.free = 0;
      tell(n, 'off', { slot, who });
      pass(n, itemOf(n, s.item), 'sauce', who, 'grill', s.perfect && who === 'you' && inMiddle(s));
    }
    return true;
  }

  // --- SAUCE: pick a brush, paint one side, the skewer rolls over, paint the other ---
  function brush(n, sauce, who = 'you') {
    if (isOver(n) || !SAUCES.includes(sauce)) return false;
    acted(n, 'sauce', who);
    n.sauce.brush = sauce;
    tell(n, 'brush', { sauce, who });
    return true;
  }
  // stroke = any number that stays the same while the finger stays down
  function dab(n, piece, stroke, who = 'you') {
    const s = n.sauce, c = s.cur;
    if (isOver(n) || !c) return false;
    acted(n, 'sauce', who);
    if (!s.brush) { tell(n, 'noBrush', { who }); return false; }
    if (piece < 0 || piece >= PIECES || c.painted[piece] === s.brush) return false;
    if (c.stroke !== null && c.stroke !== stroke) c.oneStroke = false;
    c.stroke = stroke;
    c.painted[piece] = s.brush;
    tell(n, 'dab', { piece, sauce: s.brush, who });
    if (!c.painted.every(Boolean)) return true;
    const it = itemOf(n, c.item);
    if (!c.painted.every(p => p === it.sauce)) { // wrong sauce: wiped clean, try again
      Object.assign(c, { painted: fresh(), stroke: null, missed: true });
      tell(n, 'wipe', { who });
    } else if (c.side === 0) {
      Object.assign(c, { side: 1, painted: fresh(), stroke: null });
      tell(n, 'roll', { who });
    } else {
      s.cur = null;
      pass(n, it, 'serve', who, 'sauce', who === 'you' && c.oneStroke && !c.missed);
      nextSkewer(n);
    }
    return true;
  }

  // --- SERVE: put each skewer on a plate that wants it, then hand the full plate to its customer ---
  // hand = { item: id } or { plate: ticket } or null
  const wants = (n, ticket, it) => n.items.find(i => i.ticket === ticket && i.at !== 'plate' && i.food === it.food && i.sauce === it.sauce);
  function take(n, id) {
    if (isOver(n) || !n.serve.tray.includes(id)) return false;
    acted(n, 'serve', 'you');
    n.serve.hand = { item: id };
    tell(n, 'take', { item: id });
    return true;
  }
  function place(n, ticket, who = 'you', id = n.serve.hand && n.serve.hand.item) {
    const it = id && itemOf(n, id), c = customerOf(n, ticket);
    if (isOver(n) || !it || it.at !== 'pass' || !c) return false;
    acted(n, 'serve', who);
    const twin = wants(n, ticket, it);
    if (!twin) { it.missed = true; tell(n, 'noFit', { ticket, who }); return false; }
    // Same food and same sauce is the same order: any plate that still wants it will do, and the two swap tickets.
    if (twin !== it) { twin.ticket = it.ticket; it.ticket = ticket; }
    n.serve.tray.splice(n.serve.tray.indexOf(id), 1);
    if (n.serve.hand && n.serve.hand.item === id) n.serve.hand = null;
    it.at = 'plate';
    tell(n, 'place', { ticket, item: id, who });
    if (who === 'you') n.slow.serve = 0;
    if (ticketItems(n, ticket).every(i => i.at === 'plate')) { c.ready = 0; tell(n, 'plate', { ticket }); }
    return true;
  }
  function hold(n, ticket) {
    if (isOver(n)) return false;
    acted(n, 'serve', 'you');
    if (ticket === null) { n.serve.hand = null; return true; }
    const c = customerOf(n, ticket);
    if (!c || c.ready === null) { tell(n, 'notFull', { ticket }); return false; }
    n.serve.hand = { plate: ticket };
    tell(n, 'hold', { ticket });
    return true;
  }
  function serve(n, ticket, who = 'you', held = n.serve.hand && n.serve.hand.plate) { // ticket = the customer who is offered the plate
    const c = customerOf(n, ticket);
    if (isOver(n) || !held || !c) return false;
    acted(n, 'serve', who);
    if (n.serve.hand && n.serve.hand.plate === held) n.serve.hand = null;
    if (held !== ticket) { // friendly shrug, plate handed back
      const right = customerOf(n, held); if (right) right.missed = true;
      tell(n, 'shrug', { ticket, spot: c.spot, who });
      return false;
    }
    finish(n, c, who, who === 'you' && c.ready <= TUNE.steam && !c.missed);
    return true;
  }
  function finish(n, c, who, perfect) {
    let tip = 0;
    for (const it of ticketItems(n, c.ticket)) tip += TUNE.base * TUNE.smileMult[smileOf(c)] + it.perf + (it.food === tonight(n).food || it.sauce === tonight(n).sauce ? TUNE.special : 0) + (perfect && !it.missed ? TUNE.perfectServe : 0);
    tip = Math.round(tip) * (n.rush ? TUNE.rushMult : 1);
    n.tips += tip; n.served++;
    n.stats.serve[who]++;
    if (who === 'you') n.slow.serve = 0;
    if (perfect) { n.stats.serve.perfect++; tell(n, 'perfect', { st: 'serve' }); }
    n.items = n.items.filter(i => i.ticket !== c.ticket);
    n.customers = n.customers.filter(x => x !== c);
    tell(n, 'serve', { ticket: c.ticket, spot: c.spot, plate: c.plate, tip, smile: smileOf(c), who });
    if (who === 'you') shine(n, c.size + (perfect ? 2 : 0));
  }
  // A hello perks a waiting customer up: once on arrival, and once more each time the smile drops.
  const canWave = c => c.waves <= 2 - smileOf(c);
  function wave(n, ticket) {
    const c = customerOf(n, ticket);
    if (isOver(n) || !c || !canWave(c)) return false;
    acted(n, 'serve', 'you');
    c.waves++; c.wait = Math.max(0, c.wait - TUNE.waveBack);
    tell(n, 'wave', { ticket, spot: c.spot });
    return true;
  }

  // --- who runs what ---
  function seat(n, station, who) {
    if (!STATIONS.includes(station)) return;
    n.crew[station] = who;
    n.bots[station] = { key: '', wait: 0 };
    n.still[station] = n.slow[station] = n.helping[station] = 0;
    if (station === 'serve') n.serve.hand = null;
    if (station === 'grill') n.grill.used = false;
  }
  function swapTo(n, station) { // single-screen version: you hold exactly one station
    for (const s of STATIONS) if (n.crew[s] === 'you') seat(n, s, 'bot');
    if (station) seat(n, station, 'you');
    tell(n, 'swap', { st: station });
  }

  /** A person goes from one station (or none) to another (or none). from stays with a person when somebody else is still there. */
  function hop(n, from, to, shared) {
    if (from === to) return;
    if (from && !shared) seat(n, from, 'bot');
    if (to && n.crew[to] !== 'you') seat(n, to, 'you');
    tell(n, 'swap', { st: to });
  }

  // --- bots: each looks for one thing to do, takes its time, then does it ---
  const B = TUNE.bot;
  const plans = {
    prep(n) {
      const b = n.prep.board;
      if (b) { const c = b.cuts.indexOf(false); return ['chop' + b.item + c, B.chop, () => chop(n, c, false, 'bot')]; }
      if (n.prep.todo.length) { const it = itemOf(n, n.prep.todo[0]); return ['pick' + it.id, B.pick, () => pick(n, it.food, 'bot')]; }
    },
    grill(n, only) { // only = the one place on the grill to look after, when a player minds the other
      const g = n.grill, ours = k => only == null || k === only;
      // the skewer that has been ready longest goes first
      const i = g.slots.reduce((best, s, k) => s && ours(k) && s.cook >= TUNE.cook && (best < 0 || s.cook > g.slots[best].cook) ? k : best, -1);
      if (i >= 0) { const s = g.slots[i]; return s.burnt ? ['toss' + s.item, B.off, () => tapSlot(n, i, 'bot')] : ['turn' + s.item + s.side, s.side ? B.off : B.flip, () => tapSlot(n, i, 'bot')]; }
      const to = g.slots.findIndex((s, k) => !s && ours(k));
      if (g.queue.length && to >= 0) return ['drop' + g.queue[0], B.drop, () => drop(n, null, to, 'bot')];
    },
    sauce(n) {
      const c = n.sauce.cur;
      if (!c) return;
      const want = itemOf(n, c.item).sauce;
      if (n.sauce.brush !== want) return ['brush' + c.item, B.brush, () => brush(n, want, 'bot')];
      const p = c.painted.findIndex(x => x !== want);
      return ['dab' + c.item + c.side + p, B.dab, () => dab(n, p, -1 - p, 'bot')];
    },
    serve(n) {
      const h = n.crew.serve === 'you' && n.still.serve < TUNE.help.still ? n.serve.hand : null; // leave alone what a player is holding
      const c = n.customers.filter(x => x.ready !== null && !(h && h.plate === x.ticket)).sort((a, b) => b.ready - a.ready)[0];
      if (c) return ['serve' + c.ticket, B.serve, () => serve(n, c.ticket, 'bot', c.ticket)];
      const id = n.serve.tray.find(i => !(h && h.item === i));
      if (id) { // the plate that wants it and has waited longest
        const it = itemOf(n, id), to = n.customers.find(x => wants(n, x.ticket, it));
        return ['place' + id, B.place, () => place(n, to.ticket, 'bot', id)];
      }
    },
  };
  function runBot(n, st, dt, only) {
    const b = n.bots[st], plan = plans[st](n, only);
    if (!plan) { b.key = ''; return; }
    if (b.key !== plan[0]) { b.key = plan[0]; b.wait = plan[1] * (0.85 + rand(n) * 0.3); }
    const hustle = 1 + TUNE.hustle * Math.min(4, Math.max(0, load(n, st) - 2));
    b.wait -= dt * hustle * (n.phase === 'closing' ? TUNE.closingHurry : 1);
    if (b.wait <= 0) { b.key = ''; plan[2](); }
  }

  // --- the helper at a player's station ---
  // Is there a move to make here right now? (A grill that is only cooking has none.)
  function hasMove(n, st) {
    if (st === 'prep') return !!n.prep.board || n.prep.todo.length > 0;
    if (st === 'grill') return n.grill.slots.some(s => s && s.cook >= TUNE.cook) || (n.grill.queue.length > 0 && n.grill.slots.includes(null));
    if (st === 'sauce') return !!n.sauce.cur;
    return n.serve.tray.length > 0 || n.customers.some(c => c.ready !== null);
  }
  // Is a person further down the counter standing there with nothing to do?
  const idle = (n, st) => n.crew[st] === 'you' && !resting(n, st) && (st === 'grill' ? !load(n, st) : !hasMove(n, st));
  const hungry = (n, st) => STATIONS.slice(STATIONS.indexOf(st) + 1).some(k => idle(n, k));
  function lendHand(n, st, dt) {
    const H = TUNE.help, more = hungry(n, st), was = n.helping[st];
    n.helping[st] = Math.max(0, was - dt);
    if (st === 'grill' ? load(n, st) > 0 : hasMove(n, st)) { n.still[st] += dt; n.slow[st] += dt; }
    const showing = () => { n.helping[st] = 1.2; if (!was) tell(n, 'helper', { st }); };
    if (resting(n, st)) { if (hasMove(n, st)) { showing(); runBot(n, st, dt * H.pace); } } // nobody is at it: the helper works the station
    else if (st === 'grill') { // The helper fills a place that stays empty and looks after what it put on. The player's own skewers are left to the player...
      const g = n.grill, other = g.slots.findIndex((s, k) => k !== g.mine && (!s || s.cook >= TUNE.cook)), s = g.slots[other], own = g.slots.findIndex(s => s && s.mate && s.cook > TUNE.cook + H.turn);
      if (n.slow.grill > H.slow.grill && other >= 0 && (s ? s.cook >= TUNE.cook : g.queue.length)) { showing(); runBot(n, st, dt * H.beside, other); } // ...unless they are far behind: then one place each
      else if (own >= 0) { showing(); runBot(n, st, dt * H.beside, own); }
      else if (g.queue.length && g.free > (more ? H.freeMore : H.free)) { showing(); runBot(n, st, dt * H.beside, g.slots.indexOf(null)); }
    } else if (st === 'serve') {
      const h = n.serve.hand, k = n.serve.tray.length > 1 || n.customers.some(c => c.ready !== null) ? 0.2 : 1; // more than one thing to do brings the helper sooner
      if (n.customers.some(c => c.ready > H.plate * (n.serve.tray.length > 1 ? 0.5 : 1) && !(h && h.plate === c.ticket)) || n.serve.tray.some(id => itemOf(n, id).wait > H.tray * k && !(h && h.item === id))) { showing(); runBot(n, st, dt * H.beside); }
    }
    // Chopping or brushing takes long: the helper makes the next one in line beside the player.
    const q = st === 'prep' ? n.prep.todo : st === 'sauce' ? n.sauce.queue : null;
    if (!q) return;
    const busy = n.help[st];
    if (busy) {
      showing(); busy.left -= dt;
      if (busy.left <= 0) { n.help[st] = null; pass(n, itemOf(n, busy.item), st === 'prep' ? 'grill' : 'serve', 'bot', st, false); }
    } else if ((n.slow[st] > H.slow[st] || (more && (st === 'prep' || q.length > 1))) && q.length > (st === 'prep' && !n.prep.board ? 1 : 0)) {
      const id = q.splice(st === 'prep' && !n.prep.board ? 1 : 0, 1)[0];
      itemOf(n, id).at = 'help'; n.help[st] = { item: id, left: H.item }; showing();
    }
  }

  // --- time ---
  function tick(n, dt) {
    while (dt > 1e-9 && !isOver(n)) { const d = Math.min(dt, 0.05); step(n, d); dt -= d; }
  }
  const rushAt = n => n.len * (1 - TUNE.rushPart * (tonight(n).rush || 1));
  const closingFor = n => Math.min(TUNE.closingMax, n.len / 3);
  function step(n, dt) {
    n.t += dt; n.manned += dt * people(n);
    if (!n.rush && n.t >= rushAt(n)) { n.rush = true; n.arriveIn = Math.min(n.arriveIn, 1); tell(n, 'rush'); }
    // Customers walk up in a steady flow: the fewer skewers there are to make, the sooner the next one comes.
    if (n.phase === 'open' && n.t < n.len * (1 - TUNE.lastCallPart)) {
      const left = unmade(n), todo = n.prep.todo.length;
      n.arriveIn -= dt * (left <= 3 ? 3 : left <= 5 ? 1.7 : 1) * (todo === 0 ? 5 : todo === 1 ? 2 : 1);
      if (n.customers.length < SPOTS && left < (n.t < n.len * TUNE.calmPart ? TUNE.calmMost : TUNE.openMost) && n.arriveIn <= 0) {
        arrive(n);
        n.arriveIn = (n.rush ? TUNE.gapRush : TUNE.gap) * (0.9 + rand(n) * 0.2);
      }
    }
    if (n.phase === 'open' && n.t >= n.len) { n.phase = 'closing'; if (n.customers.length) tell(n, 'closing'); }
    for (const c of n.customers) { c.wait += dt; if (c.ready !== null) c.ready += dt; }
    for (const it of n.items) { it.wait += dt; if (it.at.startsWith('to-') && (it.left -= dt) <= 0) land(n, it); }
    const g = n.grill;
    if (g.slots.length < 3 && people(n) >= TUNE.thirdPlace) g.slots.push(null);
    g.free = g.queue.length && g.slots.includes(null) ? g.free + dt : 0;
    g.slots.forEach((s, slot) => {
      if (!s) return;
      if (s.burnt) return;
      const was = slotLook(s), mid = inMiddle(s), done = TUNE.cook + TUNE.right;
      if (safe(n, s)) { if (s.cook < done) s.cook = Math.min(done, s.cook + dt); } else s.cook += dt;
      if (!mid && inMiddle(s)) tell(n, 'middle', { slot });
      if (s.cook >= done + TUNE.smoke) { s.burnt = true; n.burnt++; tell(n, 'burnt', { slot }); }
      else if (slotLook(s) !== was) tell(n, slotLook(s), { slot, side: s.side }); // 'right' or 'smoke'
    });
    const bored = STATIONS.some(st => idle(n, st));
    for (const st of STATIONS) {
      if (n.crew[st] === 'bot') { runBot(n, st, bored ? dt * TUNE.forYou : dt); finishHelp(n, st, dt); }
      else lendHand(n, st, dt);
    }
    if (n.phase === 'closing') {
      // anybody still waiting long after the moon has set gets the order packed to go
      if (n.t >= n.len + closingFor(n)) for (const c of n.customers.slice()) finish(n, c, 'bot', false);
      if (!n.customers.length) { n.phase = 'over'; clearCounter(n); tell(n, 'over'); }
    }
  }
  function finishHelp(n, st, dt) { // the player swapped away while the helper was still busy
    const h = n.help[st];
    if (h && (h.left -= dt) <= 0) { n.help[st] = null; pass(n, itemOf(n, h.item), st === 'prep' ? 'grill' : 'serve', 'bot', st, false); }
  }
  function clearCounter(n) { // nothing half-made may point at food that has gone home
    n.items = []; n.prep.todo = []; n.prep.board = null; n.grill.queue = []; n.grill.slots = [null, null];
    n.sauce.queue = []; n.sauce.cur = null; n.serve.hand = null; n.serve.tray = []; n.help = { prep: null, sauce: null };
  }

  // How many things a station has in front of it right now (shown as sticks on the station buttons).
  function load(n, st) {
    if (st === 'prep') return n.prep.todo.length + (n.prep.board ? 1 : 0);
    if (st === 'grill') return n.grill.queue.length + n.grill.slots.filter(Boolean).length;
    if (st === 'sauce') return n.sauce.queue.length + (n.sauce.cur ? 1 : 0);
    return n.serve.tray.length + n.customers.filter(c => c.ready !== null).length;
  }

  // --- a phone's copy of one station ---
  // The other stations are only counted, and nobody but Serve needs the customers. A phone can use the same actions on this copy to show at once
  // what a press does; the real night then sends its own version. Seconds change all the time, so they alone are no reason to send it again (viewKey).
  function view(n, st) {
    const count = k => Array(load(n, k)).fill(0), at = k => st === k, all = at('serve');
    const ids = { prep: () => [...n.prep.todo.slice(0, 2), n.prep.board && n.prep.board.item], grill: () => [...n.grill.queue.slice(0, 2), ...n.grill.slots.map(s => s && s.item)], sauce: () => [n.sauce.cur && n.sauce.cur.item, ...n.sauce.queue.slice(0, 1)], serve: () => [] }[st]();
    const num = x => x === null ? null : Math.round(x * 100) / 100;
    return {
      t: num(n.t), len: n.len, phase: n.phase, rush: n.rush, kind: n.kind, seat: st, watched: n.crew.grill === 'you',
      prep: at('prep') ? { todo: n.prep.todo, board: n.prep.board, missed: n.prep.missed } : { todo: count('prep'), board: null, missed: false },
      grill: at('grill') ? { queue: n.grill.queue, slots: n.grill.slots.map(s => s && { ...s, cook: num(s.cook), safe: safe(n, s) }), free: 0, mine: 0, used: true } : { queue: count('grill'), slots: [null, null], free: 0, mine: 0, used: false },
      sauce: at('sauce') ? n.sauce : { queue: count('sauce'), brush: null, cur: null },
      serve: all ? n.serve : { tray: count('serve'), hand: null },
      customers: all ? n.customers.map(c => ({ ...c, wait: num(c.wait), ready: num(c.ready) })) : [],
      items: n.items.filter(i => all ? true : ids.includes(i.id)).map(i => ({ id: i.id, ticket: i.ticket, food: i.food, sauce: i.sauce, at: i.at, perf: 0, wait: 0, left: 0 })),
      still: num(n.still[st]), helping: n.helping[st] > 0 ? 1 : 0,
    };
  }
  const MOVES = new Set(['t', 'cook', 'wait', 'ready', 'still']);
  const viewKey = v => JSON.stringify(v, (k, x) => MOVES.has(k) && typeof x === 'number' ? 0 : x);
  function fromView(v) {
    const n = Object.assign(newNight({ len: v.len }), v, { v: 4, crew: each(() => 'bot'), still: each(() => 0), helping: each(() => 0), events: [] });
    n.crew[v.seat] = 'you'; n.still[v.seat] = v.still; n.helping[v.seat] = v.helping;
    return n;
  }
  /** Between two messages only the clocks go on. Nothing burns, arrives or leaves here: the real night says so. */
  function drift(n, dt) {
    n.t += dt; for (const st of STATIONS) if (n.crew[st] === 'you' && hasMove(n, st)) n.still[st] += dt;
    for (const c of n.customers) { c.wait += dt; if (c.ready !== null) c.ready += dt; }
    n.grill.slots.forEach((s, slot) => {
      if (!s || s.burnt) return; const was = slotLook(s), mid = inMiddle(s), done = TUNE.cook + TUNE.right;
      s.cook = Math.min(s.safe ? Math.max(done, s.cook) : done + TUNE.smoke - 0.01, s.cook + dt);
      if (!mid && inMiddle(s)) tell(n, 'middle', { slot }); if (slotLook(s) !== was) tell(n, slotLook(s), { slot, side: s.side });
    });
  }

  // Take back a saved night. Anything odd gives null and never an error.
  function revive(data) {
    try {
      if (!data || data.v !== 4 || !['open', 'closing'].includes(data.phase)) return null;
      const n = JSON.parse(JSON.stringify(data));
      n.events = [];
      if (![n.t, n.len, n.tips, n.served, n.rng, n.arriveIn].every(Number.isFinite)) return null;
      if (!n.customers.every(c => ticketItems(n, c.ticket).length === c.size)) return null;
      const trial = JSON.parse(JSON.stringify(n));
      tick(trial, 5);
      return trial.t > n.t ? n : null;
    } catch (_) { return null; }
  }

  const api = { STATIONS, FOODS, SAUCES, CUTS, PIECES, SPOTS, NIGHTS, TUNE, tonight, people, lamps, rushAt, hop, view, viewKey, fromView, drift, newNight, tick, pick, chop, drop, tapSlot, brush, dab, take, place, hold, serve, wave, canWave,
    wants, seat, swapTo, smileOf, slotLook, inMiddle, MIDDLE, starGoals, starsOf, load, hasMove, itemOf, ticketItems, customerOf, revive };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SCRules = api;
})(typeof self !== 'undefined' ? self : this);
