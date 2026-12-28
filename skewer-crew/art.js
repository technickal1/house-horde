// Skewer Crew: puts the pictures on the page. Every picture is a sprite rendered from a 3D model (tools/skewer-art) and packed into the
// four files in art/. art/sprites.js says where each one sits.
//
// The three foods have three outlines (a drumstick, a cob of corn, a mushroom), and every step leaves a mark that is more than a colour:
// raw food is one whole piece, chopped food is pieces with a pale cut side, one grilled side shows stripes and two show a lattice, burnt food
// is a shrunken black lump with curled edges and pale cracks, and
// each sauce has its own shape (honey runs down in drips, chilli is a zigzag, salt is square grains).
(function (root) {
  'use strict';
  // The models are painted with these, and tools/colorblind.mjs checks both these and the colours as they came out of the render.
  // Each one is used for the one thing it is named after and for nothing else in the game.
  const FOOD_COLORS = { chicken: '#e8a27c', corn: '#ffe24d', mushroom: '#8a6552' };
  const SAUCE_COLORS = { sweet: '#cb7200', spicy: '#9c1018', plain: '#ffffff' };
  const YOU = '#414bc1';   // the party kit's first player colour; always with its stripes and the word YOU
  const WOOD = '#6a3a20';  // every button nobody has picked
  const TICKET = '#1b1230'; // the ticket stubs: dark, notched, white number; nothing else has that shape
  const INK = '#2b1a14';   // the outline round every sprite, and dark words
  // The grill's meter. Each part has a pattern too: raw is hatched, just right is plain with a raised block, smoking has jagged teeth.
  const METER = { raw: '#8a80a3', right: '#fff0d2', smoke: '#2a2230' };
  const FOLK = ['bear', 'bunny', 'frog', 'hedgehog', 'cat', 'sheep', 'penguin', 'mouse']; // neighbours in the line look as different as possible

  // Players with a phone: the party kit's players, each with a shape and a name as well. Blue is the one at the stall's own screen (and always means "you"
  // there), so phones take the others first.
  const LOOKS = [
    { name: 'Blue', color: '#414bc1', d: 'M50 5A45 45 0 1 1 49.9 5Z' }, { name: 'Rust', color: '#a23304', d: 'M50 8 95 90H5Z' }, { name: 'Yellow', color: '#fffe30', d: 'M11 11H89V89H11Z' },
    { name: 'Ice', color: '#a1fffb', d: 'M50 3 97 50 50 97 3 50Z' }, { name: 'Lilac', color: '#9689ff', d: 'M34 5H66V34H95V66H66V95H34V66H5V34H34Z' }, { name: 'Olive', color: '#b09928', d: 'M64 5A46 46 0 1 0 95 68 36 36 0 0 1 64 5Z' },
  ];

  const api = { LOOKS, FOOD_COLORS, SAUCE_COLORS, YOU, WOOD, TICKET, INK, METER, FOLK };
  if (typeof module === 'object' && module.exports) { module.exports = api; return; } // the model builder and the colour check only need the colours

  const S = root.SCSprites, pc = v => (v * 100).toFixed(3) + '%';
  // One rectangle of a packed picture as a background. Percentages, so it follows whatever size the element has.
  const spot = (a, x, y, w, h) => { const [W, H] = S.size[a]; return `background-size:${pc(W / w)} ${pc(H / h)};background-position:${pc(x / Math.max(1, W - w))} ${pc(y / Math.max(1, H - h))}`; };
  /** A sprite, 1em high. cls: "wide" = as wide as its parent, "fill" = stretched over its parent. */
  const places = {}; // worked out once for each sprite
  function pic(name, cls = '', style = '') {
    const p = places[name] || (() => { const [a, x, y, w, h] = S.at[name]; return places[name] = [a, `--r:${(w / h).toFixed(4)};${spot(a, x, y, w, h)}`]; })();
    return `<i class="pic a-${p[0]} ${cls}" style="${p[1]};${style}"></i>`;
  }
  /** A surface of any size: the corners keep their shape (edge = how many pixels of the sprite they take), the middle stretches. */
  function nine(name, edge) {
    const [a, x, y, w, h] = S.at[name], X = [[x, edge], [x + edge, w - 2 * edge], [x + w - edge, edge]], Y = [[y, edge], [y + edge, h - 2 * edge], [y + h - edge, edge]];
    return `<div class="nine" aria-hidden="true">${Y.flatMap(([b, q]) => X.map(([c, p]) => `<i class="a-${a}" style="${spot(a, c, b, p, q)}"></i>`)).join('')}</div>`;
  }
  const state = (food, o) => `${food}-${o.burnt ? 'burnt' : o.sauce || +o.marks || 0}`; // marks: 0 raw, 1 one side grilled, 2 both sides
  /** One food as a small picture. o: stick (chopped, on its skewer), marks, sauce, burnt. */
  function icon(food, o = {}) {
    return o.stick ? `<span class="ic">${pic('skewer', 'bar')}${pic(state(food, o))}</span>` : `<span class="ic">${pic(food + '-raw')}</span>`;
  }

  // --- the big one in the station panel, 240 x 60 units ---
  const PX = i => 36 + i * 44;      // left edge of piece i
  const CUT_X = i => 78 + i * 44;   // the dotted line after piece i
  const box = (x, y, w, h) => `left:${pc(x / 240)};top:${pc(y / 60)};width:${pc(w / 240)};height:${pc(h / 60)}`;
  /** The food in the panel. o.cuts = the raw piece on the board with its three cuts; otherwise four pieces on a stick. o.next = the marks that slowly appear on top (.next in the page's styles). */
  function food(kind, o = {}) {
    let out = '';
    if (o.cuts) {
      out = pic(`${kind}-cut${o.cuts.reduce((n, c, k) => n + (c ? 1 << k : 0), 0)}`, 'part', box(-16, -16, 272, 92));
      o.cuts.forEach((c, k) => { if (!c) out += `<i class="cutline" style="left:${pc(CUT_X(k) / 240)}"><b></b></i>`; });
    } else {
      out = pic('stick', 'part', box(2, 22, 236, 16));
      const four = f => [0, 1, 2, 3].map(i => pic(f(i), 'part', box(PX(i) - 8, 2, 56, 56))).join('');
      out += four(i => state(kind, { marks: o.marks, burnt: o.burnt, sauce: o.painted && o.painted[i] }));
      if (o.next) out += `<div class="next">${four(() => state(kind, { marks: o.next }))}</div>`;
    }
    return `<div class="food ${o.cls || ''}" aria-hidden="true">${out}</div>`;
  }

  /** A ticket stub with its number: the only dark notched shape in the game. */
  const ticket = n => `<svg class="stub" viewBox="0 0 48 34" role="img" aria-label="ticket ${n}"><path d="M4 2H44V11A6 6 0 0 0 44 23V32H4V23A6 6 0 0 0 4 11Z" fill="${TICKET}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="24" y="${n > 9 ? 24.5 : 26}" text-anchor="middle" font-size="${n > 9 ? 21 : 25}" font-weight="900" fill="#fff">${n}</text></svg>`;

  /** Who somebody is: a shape in their color and their name on a dark label. */
  const badge = (i, words = true) => { const l = LOOKS[i]; return l ? `<span class="badge"><svg class="shape" viewBox="-6 -6 112 112" aria-hidden="true"><path d="${l.d}" fill="${l.color}" stroke="#fff" stroke-width="9" stroke-linejoin="round"/></svg>${words ? l.name : ''}</span>` : ''; };

  root.SCArt = Object.assign(api, { badge, pic, nine, icon, food, ticket, PX, CUT_X });
})(typeof self !== 'undefined' ? self : this);
