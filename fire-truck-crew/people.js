// Who's playing: the nine player colours of the party kit, in its order, each with a pattern of its own (never colour alone).
// A plain script, shared by the game and the phone page.
'use strict';
window.FT_PEOPLE = (() => {
  const colors = ['#414bc1', '#a23304', '#fffe30', '#a1fffb', '#9689ff', '#b09928', '#2cb2ac', '#ff488f', '#696f63'], light = [0, 1, 8], made = [];
  const names = ['Blue', 'Rust', 'Yellow', 'Ice', 'Lilac', 'Olive', 'Teal', 'Pink', 'Grey'], mark = (i) => (light.includes(i) ? '#ffffff' : '#1d2b4a');
  // each draws one 24 x 24 tile that repeats
  const draw = [
    (g) => { for (const k of [-24, 0, 24]) { g.moveTo(k, 24); g.lineTo(k + 24, 0); } }, (g) => { g.moveTo(17, 12); g.arc(12, 12, 5, 0, 7); }, (g) => { g.moveTo(0, 12); g.lineTo(24, 12); g.moveTo(12, 0); g.lineTo(12, 24); },
    (g) => { g.moveTo(-6, 18); g.lineTo(6, 6); g.lineTo(18, 18); g.lineTo(30, 6); }, (g) => { g.moveTo(12, 0); g.lineTo(12, 24); }, (g) => { g.moveTo(0, 12); g.lineTo(24, 12); }, (g) => { g.moveTo(6, 6); g.lineTo(18, 18); g.moveTo(18, 6); g.lineTo(6, 18); },
    (g) => { g.moveTo(12, 3); g.lineTo(21, 12); g.lineTo(12, 21); g.lineTo(3, 12); g.closePath(); }, () => {},
  ];
  /** The pattern as a small picture that tiles. */
  function tile(i) { if (made[i]) return made[i]; const c = document.createElement('canvas'); c.width = c.height = 24; const g = c.getContext('2d'); g.fillStyle = colors[i]; g.fillRect(0, 0, 24, 24); g.strokeStyle = mark(i); g.lineWidth = 4.5; g.beginPath(); draw[i](g); g.stroke(); return (made[i] = c); }
  const css = (i) => `url(${tile(i).toDataURL()}) 0 0/1em 1em, ${colors[i]}`;
  /** Letters, digits, spaces and simple marks, 10 at most. */
  const okName = (v) => typeof v === 'string' && /^[\p{L}\p{N}][\p{L}\p{N} .'-]{0,9}$/u.test(v);
  return { colors, names, mark, tile, css, okName };
})();
