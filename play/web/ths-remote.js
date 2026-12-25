// A TV remote for a game made for touch: the arrows move a ring from one thing to press to the next, and OK presses it.
// sync.mjs adds it to such a game's page. A game that listens to the remote itself (window.onRemoteKey) keeps its own way.
(() => {
  if (!window.thsApp || !thsApp.tv() || window.onRemoteKey) return;
  const THINGS = 'button, a[href], [data-zone]'; // data-zone: Skewer Crew's food, where Space does the station's move
  const ring = document.createElement('div');
  ring.style.cssText = 'position:fixed;left:0;top:0;z-index:9998;pointer-events:none;border:4px solid #1b1230;outline:5px solid #ffc83d;border-radius:16px;box-sizing:border-box';
  document.body.append(ring);
  let on = null, x = innerWidth / 2, y = innerHeight / 2;
  const box = e => { const r = e.getBoundingClientRect(); return { r, x: r.x + r.width / 2, y: r.y + r.height / 2 }; };
  /** What can be pressed right now: on the screen, and not covered by a card. */
  const things = () => [...document.querySelectorAll(THINGS)].filter(e => {
    if (e.disabled || !e.checkVisibility({ visibilityProperty: true })) return false;
    const b = box(e); if (b.r.width < 8 || b.r.height < 8) return false;
    const top = document.elementFromPoint(b.x, b.y); return !!top && (e.contains(top) || top.contains(e) && top !== document.body && top !== document.documentElement);
  });
  const pick = e => { on = e; const b = box(e); x = b.x; y = b.y; show(); };
  /** The page redraws its buttons as it goes, so the ring stays by place: the same thing, or the nearest one to it. */
  function settle() {
    const all = things(); if (!all.length) { on = null; return all; }
    if (!all.includes(on)) {
      const main = all.find(e => e.matches('.big')) || all.find(e => e === window.__skewer?.next), far = e => { const b = box(e); return Math.hypot(b.x - x, b.y - y); };
      pick(main || all.reduce((a, b) => far(b) < far(a) ? b : a));
    }
    return all;
  }
  function show() {
    ring.hidden = !on; if (!on) return;
    const { r } = box(on), tag = [...on.querySelectorAll('.you-tag')].find(t => +getComputedStyle(t).opacity > 0.1)?.getBoundingClientRect();
    // the YOU label sticks out over the edge: leave a gap in the ring there
    if (tag) { const x0 = tag.left - r.x + 4, x1 = tag.right - r.x + 8, y0 = tag.top - r.y + 4, y1 = tag.bottom - r.y + 8; ring.style.clipPath = `path(evenodd, "M-9,-9H${r.width + 21}V${r.height + 21}H-9ZM${x0},${y0}H${x1}V${y1}H${x0}Z")`; } else ring.style.clipPath = 'none';
    ring.style.transform = `translate(${r.x - 6}px,${r.y - 6}px)`; ring.style.width = r.width + 12 + 'px'; ring.style.height = r.height + 12 + 'px';
  }
  setInterval(() => { settle(); show(); }, 150);
  const WAY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  window.thsKey = (player, key, down) => {
    if (!down) return;
    const all = settle(), way = WAY[key]; if (!on) return;
    if (way) {
      const from = box(on); let best = null, least = 1e9;
      for (const e of all) {
        if (e === on) continue;
        const b = box(e), along = (b.x - from.x) * way[0] + (b.y - from.y) * way[1], side = Math.abs((b.x - from.x) * way[1]) + Math.abs((b.y - from.y) * way[0]);
        if (along > 4 && along + side * 2 < least) { least = along + side * 2; best = e; }
      }
      if (best) pick(best);
    } else if (key === 'Enter') {
      if (on.dataset.zone) document.body.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
      else on.click();
    }
  };
  /** Back: from the night to its how-to card, and from any card out to the games. */
  window.scBack = () => {
    const home = document.getElementById('home'); if (!home || !home.hidden) return false;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); return !home.hidden;
  };
})();
