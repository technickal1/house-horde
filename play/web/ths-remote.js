// A TV remote for a game made for touch: the arrows move a ring from one thing to press to the next, and OK presses it.
// sync.mjs adds it to such a game's page. A game that listens to the remote itself (window.onRemoteKey) keeps its own way.
(() => {
  if (!window.thsApp || !thsApp.tv() || window.onRemoteKey) return;
  const THINGS = 'button, a[href], [data-zone]'; // data-zone: Skewer Crew's food, where Space does the station's move
  const ring = document.createElement('div');
  ring.style.cssText = 'position:fixed;left:0;top:0;z-index:9998;pointer-events:none;border:4px solid #1b1230;outline:5px solid #ffc83d;border-radius:16px;box-sizing:border-box';
  document.body.append(ring);
  let tool = null, busy = false, wanted = null; // the food or sauce picked last; is there work under the ring on the board
  const zone = () => document.querySelector('[data-zone]');
  let on = null, ticks = 0, card = null, shown = null, shownAt = '', shownAs = '', x = innerWidth / 2, y = innerHeight / 2;
  const box = e => { const r = e.getBoundingClientRect(); return { r, x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  /** Can this be pressed right now: on the screen, and not covered by a card. */
  const open = e => {
    if (!e.isConnected || e.disabled || !e.checkVisibility({ visibilityProperty: true })) return false;
    const b = box(e); if (b.r.width < 8 || b.r.height < 8) return false;
    const top = document.elementFromPoint(b.x, b.y); return !!top && (e.contains(top) || top.contains(e) && top !== document.body && top !== document.documentElement);
  };
  // Looking at every button is slow on a TV, so it happens only for an arrow press, a card, or once the ringed thing is gone.
  const things = () => [...document.querySelectorAll(THINGS)].filter(open);
  const pick = e => { on = e; ticks = 0; const b = box(e); x = b.x; y = b.y; show(); };
  /** The page redraws its buttons as it goes, so the ring stays by place: the same thing, or the nearest one to it. */
  function settle() {
    const all = things(); if (!all.length) { on = null; return all; }
    if (!all.includes(on)) {
      const main = all.find(e => e.matches('.big')) || all.find(e => e === window.__skewer?.next), far = e => { const b = box(e); return Math.hypot(b.x - x, b.y - y); };
      pick(main || all.reduce((a, b) => far(b) < far(a) ? b : a));
    }
    return all;
  }
  // Skewer Crew with everybody on phones: the TV shows the stall alone, and the ring stays away until somebody uses the remote.
  let used = -1e9; const resting = () => performance.now() - used > 8000 && !!document.querySelector('#app.crew-view') && [...document.querySelectorAll('#home, #card')].every(e => e.hidden);
  function show() {
    ring.hidden = !on || off() || resting(); if (ring.hidden) return;
    const { r } = box(on), at = [r.x, r.y, r.width, r.height, on.className].join(); if (on === shown && at === shownAt) return; shown = on; shownAt = at; shownAs = on.className;
    const tag = [...on.querySelectorAll('.you-tag')].find(t => +getComputedStyle(t).opacity > 0.1)?.getBoundingClientRect();
    // the YOU label sticks out over the edge: leave a gap in the ring there
    if (tag) { const x0 = tag.left - r.x + 4, x1 = tag.right - r.x + 8, y0 = tag.top - r.y + 4, y1 = tag.bottom - r.y + 8; ring.style.clipPath = `path(evenodd, "M-9,-9H${r.width + 21}V${r.height + 21}H-9ZM${x0},${y0}H${x1}V${y1}H${x0}Z")`; } else ring.style.clipPath = 'none';
    ring.style.transform = `translate(${r.x - 6}px,${r.y - 6}px)`; ring.style.width = r.width + 12 + 'px'; ring.style.height = r.height + 12 + 'px';
  }
  // 'noring' in the address hides the ring and skips the looking, to compare speed; the remote still works.
  const off = () => /noring/.test(location.href);
  // Even asking where one thing is makes the browser lay out the page early, so in a quiet moment this only reads what
  // costs nothing: is the ringed thing still there, did a card open or close. It follows the thing closely for a second
  // after it got the ring (things slide in), then looks once a second.
  setInterval(() => {
    if (off()) { ring.hidden = true; return; }
    const now = [...document.querySelectorAll('#home, #card')].map(e => e.hidden).join();
    if (now === card && on && on === zone()) { const pot = !!window.__skewer?.next?.matches('.tool'); if (pot && busy) turn(); busy = !pot; } else busy = false; // (only when it changes, so the arrows can still cross the board)
    const want = window.__skewer?.next; if (want !== wanted) { wanted = want; other(); }
    if (!on || !on.isConnected || on.disabled || now !== card) { card = now; ticks = 0; settle(); show(); return; }
    if (++ticks > 7 && ticks % 7 && on.className === shownAs) return;
    if (!box(on).r.width) settle();
    show();
  }, 150);
  /** Picked the right food or sauce: on to the board, where the work is. Done there: back to the pots. */
  function work() {
    const z = zone(); if (!z || !window.__skewer) return;
    if (on.matches('.tool')) { tool = on.dataset.v; if (!window.__skewer.next && open(z)) pick(z); } else turn();
    busy = on === z; // known from the press itself: a slow TV can finish a skewer between two looks
  }
  /** On the board, but a pot has to be picked first. At Chop: the last food, to choose from there. At Sauce the next
   *  skewer slides in by itself, and brushing it with the old sauce would spoil it, so the ring goes to the right pot. */
  function turn() {
    const z = zone(), next = on && on === z && window.__skewer?.next; if (!next || !next.matches('.tool')) return false;
    const back = z.dataset.zone === 'board' && [...document.querySelectorAll('.tool')].find(e => e.dataset.v === tool) || next;
    if (open(back)) pick(back); return true;
  }
  /** On the pot that is in hand already, while the skewer that slid in needs another one: on to that pot. */
  function other() {
    const next = window.__skewer?.next; if (!on || !next || next === on || !on.matches('.tool.sel') || !next.matches('.tool') || !open(next)) return false;
    pick(next); return true;
  }
  const WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  window.thsKey = (player, key, down) => {
    if (!down) return;
    const asleep = resting(); used = performance.now(); if (asleep) { settle(); shown = null; show(); return; } // the first press only brings the ring back
    const way = WAY[key], all = way || !on || !open(on) ? settle() : null; if (!on) return;
    if (way) {
      const from = box(on); let best = null, least = 1e9;
      for (const e of all) {
        if (e === on) continue;
        const b = box(e), along = (b.x - from.x) * way[0] + (b.y - from.y) * way[1], side = Math.abs((b.x - from.x) * way[1]) + Math.abs((b.y - from.y) * way[0]);
        if (along > 4 && along + side * 2 < least) { least = along + side * 2; best = e; }
      }
      if (best) pick(best);
    } else if (key === 'Enter') {
      if (turn() || other()) return; // a press meant for the last skewer never lands on the next one
      if (on.dataset.zone) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
      else on.click();
      work();
    }
  };
  /** Back: from the night to its how-to card, and from any card out to the games. */
  window.scBack = () => {
    const home = document.getElementById('home'); if (!home || !home.hidden) return false;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return !home.hidden;
  };
})();
