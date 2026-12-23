// Skewer Crew: the drawings, as small pieces of SVG text, so the page, the icon maker and the colour check all use the same ones.
//
// The three foods have three outlines (a drumstick, a corn cob with leaves, a mushroom), and every step leaves a mark that is
// more than a colour: raw food is one whole piece, chopped food is four pieces on a stick, grilled food has dark bars, and
// each sauce has its own shape (honey runs down in drips, chilli is flakes, salt is square grains).
(function (root) {
  'use strict';
  // Checked by tools/colorblind.mjs. Each one is used for the one thing it is named after and for nothing else in the game.
  const FOOD_COLORS = { chicken: '#e8a27c', corn: '#ffe24d', mushroom: '#8a6552' };
  const SAUCE_COLORS = { sweet: '#c96f00', spicy: '#9c1018', plain: '#ffffff' };
  const YOU = '#414bc1';   // the party kit's first player colour; always with its stripes and the word YOU
  const WOOD = '#6a3a20';  // every button nobody has picked
  const TICKET = '#1b1230'; // the ticket stubs: dark, notched, white number; nothing else has that shape
  const INK = '#2b1a14', BONE = '#fff6e2', F = FOOD_COLORS, S = SAUCE_COLORS;
  const line = (w = 2.4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;

  // --- one food on a stick, 48 x 48: orders, the counter, plates, buttons ---
  const BODY = {
    chicken: `<g transform="rotate(42 24 18)"><path d="M21 28L20 38Q14 37 14.500 41.500 15 45 19 43.500 20 47.500 24 47 28 47.500 29 43.500 33 45 33.500 41.500 34 37 28 38L27 28Z" fill="${BONE}" ${line(2)}/><path d="M24 2C36 2 42 10 41 18 40 26 32 32 24 32 16 32 8 26 7 18 6 10 12 2 24 2Z" fill="${F.chicken}" ${line()}/><path d="M14 12Q17 7 22 6.500" stroke="#ffe0cb" stroke-width="3" stroke-linecap="round" fill="none"/></g>`,
    corn: `<path d="M24 46Q10 44 6 26 14 29 19 38 M24 46Q38 44 42 26 34 29 29 38" fill="#5b8a3a" ${line(2)}/><path d="M24 1.500Q35 7 34 24 33 40 24 44 15 40 14 24 13 7 24 1.500Z" fill="${F.corn}" ${line()}/><path d="M20 6V40M28 6V40M15.500 13H32.500M14.500 20H33.500M14.500 27H33.500M16 34H32" stroke="#a67a00" stroke-width="1.500" fill="none"/>`,
    mushroom: `<path d="M17 24H31L32 41Q32 46 24 46 16 46 16 41Z" fill="${BONE}" ${line(2)}/><path d="M1.500 25Q1 3 24 3 47 3 46.500 25 46 30 24 30 2 30 1.500 25Z" fill="${F.mushroom}" ${line()}/><path d="M9 16Q13 8 21 7" stroke="#c6a18c" stroke-width="3" stroke-linecap="round" fill="none"/>`,
  };
  const BARS = `<path d="M13 23L22 9M22 26L32 11" stroke="${INK}" stroke-width="3.600" stroke-linecap="round"/>`;
  const TOP = { // the sauce on top, over the upper half
    sweet: `<path d="M11 12Q24 1 37 12L36 21Q33.500 26 31 20 28 17 26.500 23 24 31 21.500 22 19 17 17 21 13 26 12 19Z" fill="${S.sweet}" ${line(1.8)}/><path d="M17 11Q22 7.500 27 8.500" stroke="#ffe2a8" stroke-width="2.400" stroke-linecap="round" fill="none"/>`,
    spicy: `<g fill="${S.spicy}" stroke="#fff" stroke-width="1.100"><path d="M13 9l7 1-5 6ZM25 5l7 3-6 4ZM31 14l6 3-6 4ZM19 17l7 0-4 6ZM11 19l5 2-4 4ZM28 23l5 0-3 5Z"/></g>`,
    plain: `<g fill="${S.plain}" stroke="${INK}" stroke-width="1.200"><path d="M13 9h5v5h-5ZM24 6h5v5h-5ZM31 13h5v5h-5ZM19 16h5v5h-5ZM11 20h5v5h-5ZM27 22h5v5h-5Z"/></g>`,
  };
  /** One food. o: stick, marks (grilled), sauce. */
  function icon(food, o = {}) {
    return `<svg class="ic" viewBox="0 0 48 48" aria-hidden="true">${o.stick ? `<path d="M-3 18H51" stroke="${INK}" stroke-width="5.500" stroke-linecap="round"/><path d="M-3 18H51" stroke="#f0cf98" stroke-width="3" stroke-linecap="round"/>` : ''}${BODY[food]}${o.marks ? BARS : ''}${o.sauce ? TOP[o.sauce] : ''}</svg>`;
  }

  // --- the big one in the station panel, 240 x 64 ---
  const PX = i => 36 + i * 44;      // left edge of piece i
  const CUT_X = i => 78 + i * 44;   // the dotted line after piece i
  const PIECE = { // 40 x 48 each
    chicken: `<path d="M6 13Q12 3 22 6 34 3 37 15 40 27 33 40 22 48 10 42 0 34 6 13Z" fill="${F.chicken}" ${line()}/><path d="M12 15Q18 10 26 12" stroke="#ffe0cb" stroke-width="3.500" fill="none" stroke-linecap="round"/><circle cx="21" cy="30" r="5" fill="${BONE}" ${line(1.6)}/>`,
    corn: `<rect x="2" y="4" width="36" height="42" rx="9" fill="${F.corn}" ${line()}/><path d="M14 5V45M26 5V45M3 15H37M3 25H37M3 35H37" stroke="#a67a00" stroke-width="1.800"/>`,
    mushroom: `<rect x="12" y="24" width="16" height="23" rx="6" fill="${BONE}" ${line()}/><path d="M0 28Q1 3 20 3 39 3 40 28 20 35 0 28Z" fill="${F.mushroom}" ${line()}/><path d="M8 18Q12 10 19 9" stroke="#c6a18c" stroke-width="3.500" fill="none" stroke-linecap="round"/>`,
  };
  const WHOLE = { // raw, before the knife: one piece across the whole board
    chicken: `<path d="M34 34Q34 8 74 6 104 -2 140 6 196 10 210 24 218 34 200 42 160 58 110 54 40 58 34 34Z" fill="${F.chicken}" ${line(3)}/><path d="M56 20Q80 11 104 14M150 20Q172 22 186 28" stroke="#ffe0cb" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M70 40Q84 32 96 40M118 36Q132 28 146 36" stroke="#a7623f" stroke-width="2.600" fill="none" stroke-linecap="round"/>`,
    corn: `<path d="M44 30Q30 6 4 8 14 20 10 30 14 40 4 52 30 54 44 30Z" fill="#5b8a3a" ${line(3)}/><path d="M36 30Q36 6 70 5H176Q206 8 212 30 206 52 176 55H70Q36 54 36 30Z" fill="${F.corn}" ${line(3)}/><path d="M42 17.500H203M38 30H210M42 42.500H203M52 9V51M67 5V55M82 5V55M97 5V55M112 5V55M127 5V55M142 5V55M157 5V55M172 5V55M187 8V52" stroke="#a67a00" stroke-width="1.800"/>`,
    mushroom: `<rect x="104" y="15" width="106" height="30" rx="13" fill="${BONE}" ${line(3)}/><path d="M108 -12Q34 -4 34 30 34 64 108 72 128 70 120 50 114 30 120 10 128 -10 108 -12Z" fill="${F.mushroom}" ${line(3)}/><path d="M50 20Q62 4 86 -1" stroke="#c6a18c" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M146 24H196M146 36H196" stroke="#cdb78f" stroke-width="2.200" stroke-linecap="round"/>`,
  };
  const MARKS = `<g class="marks" stroke="${INK}" stroke-width="4.600" stroke-linecap="round"><path d="M9 34L20 14M20 38L31 18"/></g>`;
  const GLAZE = {
    sweet: `<path d="M3 13Q20 -1 37 13V26Q34 35 30 26 26 21 23.500 32 20 43 16.500 31 14 23 10 29 4 34 3 25Z" fill="${S.sweet}" ${line(2)}/><path d="M10 13Q17 7 25 10" stroke="#ffe2a8" stroke-width="3.600" fill="none" stroke-linecap="round"/>`,
    spicy: `<g fill="${S.spicy}" stroke="#fff" stroke-width="1.400"><path d="M5 10l10 1-7 9ZM21 5l10 4-9 6ZM29 17l9 4-9 6ZM15 20l10 0-6 9ZM4 26l8 3-6 7ZM25 30l9 1-5 8ZM13 34l8 2-6 7Z"/></g>`,
    plain: `<g fill="${S.plain}" stroke="${INK}" stroke-width="1.500"><path d="M6 9h7v7h-7ZM20 6h7v7h-7ZM29 16h7v7h-7ZM14 19h7v7h-7ZM4 26h7v7h-7ZM24 28h7v7h-7ZM12 35h7v7h-7Z"/></g>`,
  };
  /** The food in the panel. o.cuts = the raw piece on the board with its three cuts; otherwise four pieces on a stick. */
  function food(kind, o = {}) {
    let out = '';
    if (o.cuts) for (let i = 0; i < 4; i++) {
      let push = 0; o.cuts.forEach((c, k) => { if (c) push += i > k ? 5 : -5; }); // cut pieces spring apart
      out += `<g class="pc" style="transform:translateX(${push}px)"><g clip-path="url(#sc-cut${i})">${WHOLE[kind]}</g></g>`;
    } else {
      out = `<path d="M3 30H237" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M4 30H236" stroke="#f0cf98" stroke-width="4.500" stroke-linecap="round"/>`;
      for (let i = 0; i < 4; i++) { const s = o.painted && o.painted[i]; out += `<g transform="translate(${PX(i)} 5)">${PIECE[kind]}${o.marks ? MARKS : ''}${s ? `<g class="glaze">${GLAZE[s]}</g>` : ''}</g>`; }
    }
    if (o.cuts) o.cuts.forEach((c, k) => { if (!c) out += `<path class="cutline" d="M${CUT_X(k)} -9V70"/><path class="cutarrow" d="M${CUT_X(k) - 8} -24h16l-8 13z"/>`; });
    return `<svg class="food ${o.cls || ''}" viewBox="0 0 240 60" aria-hidden="true">${out}</svg>`;
  }
  // the four slices of a whole piece, used by food(); the page holds them once
  const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${[[-20, 98], [78, 44], [122, 44], [166, 100]].map(([x, w], i) => `<clipPath id="sc-cut${i}"><rect x="${x}" y="-30" width="${w}" height="120"/></clipPath>`).join('')}</defs></svg>`;

  /** A ticket stub with its number: the only dark notched shape in the game. */
  const ticket = n => `<svg class="stub" viewBox="0 0 48 34" role="img" aria-label="ticket ${n}"><path d="M4 2H44V11A6 6 0 0 0 44 23V32H4V23A6 6 0 0 0 4 11Z" fill="${TICKET}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><text x="24" y="26" text-anchor="middle" font-size="25" font-weight="900" fill="#fff">${n}</text></svg>`;

  const api = { FOOD_COLORS, SAUCE_COLORS, YOU, WOOD, TICKET, INK, icon, food, ticket, DEFS, PX, CUT_X };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SCArt = api;
})(typeof self !== 'undefined' ? self : this);
