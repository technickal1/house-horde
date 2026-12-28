// Sprout Swap levels. Map letters: . plain  # hole  w weed  W double weed  r rock  R big rock  m mud  v vine
// Goals: {k:'weed'} pull every weed, {k:'t', t, n} collect n pieces of type t (0 strawberry, 1 carrot,
// 2 sunflower, 3 leaf, 4 raindrop, 5 grapes), {k:'rock'}, {k:'mud'}, {k:'vine'}, {k:'acorn', n}.
// how: the little picture on the start card (art.js, drawHow), on the level where something new is worth showing.
// Moves are tuned with tools/sprout-sim.mjs (a bot that plays each level many times).
(function (root) {
  const AREAS = [
    { name: 'Front Yard', sky: ['#8fd3ff', '#c9ecff'], grass: ['#7cc85a', '#4f9e3e'] },
    { name: 'Veggie Patch', sky: ['#ffc98a', '#fff0cf'], grass: ['#a9c457', '#6b8f36'] },
  ];
  const L = (o) => o;
  const LEVELS = [
    // 1: learn to swap
    L({ moves: 20, types: 5, seed: 101, how: 'swap', goals: [{ k: 't', t: 2, n: 12 }],
      map: ['........', '........', '........', '........', '........', '........', '........', '........'] }),
    // 2: first weeds, in the middle
    L({ moves: 18, types: 5, seed: 202, how: 'weed', goals: [{ k: 'weed' }],
      map: ['........', '........', '..wwww..', '..wwww..', '..wwww..', '..wwww..', '........', '........'] }),
    // 3: two kinds to collect
    L({ moves: 20, types: 5, seed: 303, how: 'row', goals: [{ k: 't', t: 3, n: 18 }, { k: 't', t: 4, n: 18 }],
      map: ['........', '........', '........', '........', '........', '........', '........', '........'] }),
    // 4: a weed cross
    L({ moves: 22, types: 5, seed: 404, goals: [{ k: 'weed' }],
      map: ['...ww...', '...ww...', '...ww...', 'wwwwwwww', 'wwwwwwww', '...ww...', '...ww...', '...ww...'] }),
    // 5: corners cut, weeds along the bottom
    L({ moves: 22, types: 5, seed: 505, how: 'bug', goals: [{ k: 'weed' }],
      map: ['#......#', '........', '........', '........', '........', 'wwwwwwww', 'wwwwwwww', '#wwwwww#'] }),
    // 6: lots of berries and carrots
    L({ moves: 22, types: 5, seed: 606, how: 'bomb', goals: [{ k: 't', t: 0, n: 30 }, { k: 't', t: 1, n: 30 }],
      map: ['........', '........', '........', '........', '........', '........', '........', '........'] }),
    // 7: tough weeds in the middle (two pulls each)
    L({ moves: 22, types: 5, seed: 707, goals: [{ k: 'weed' }],
      map: ['........', '.ww..ww.', '.wWWWWw.', '..WWWW..', '..WWWW..', '.wWWWWw.', '.ww..ww.', '........'] }),
    // 8: a diamond garden bed
    L({ moves: 26, types: 5, seed: 808, goals: [{ k: 'weed' }],
      map: ['###ww###', '##wwww##', '#ww..ww#', 'ww....ww', 'ww....ww', '#ww..ww#', '##wwww##', '###ww###'] }),
    // 9: the whole bottom half
    L({ moves: 24, types: 5, seed: 909, goals: [{ k: 'weed' }],
      map: ['........', '........', '........', '........', 'wwwwwwww', 'wwwwwwww', 'wwwwwwww', 'wwwwwwww'] }),
    // 10: a ring of weeds (tough in the corners), and sunflowers
    L({ moves: 28, types: 5, seed: 1010, how: 'bloom', goals: [{ k: 'weed' }, { k: 't', t: 2, n: 15 }],
      map: ['WwwwwwwW', 'w......w', 'w......w', 'w......w', 'w......w', 'w......w', 'w......w', 'WwwwwwwW'] }),
    // 11: grapes join the garden
    L({ moves: 28, types: 6, seed: 1111, goals: [{ k: 'weed' }, { k: 't', t: 5, n: 15 }],
      map: ['#......#', '........', 'ww....ww', 'wwwwwwww', 'wwwwwwww', 'ww....ww', '........', '#......#'] }),
    // 12: the big weed-out
    L({ moves: 40, types: 6, seed: 1212, goals: [{ k: 'weed' }],
      map: ['wwwwwwww', 'wwwwwwww', 'ww....ww', 'wwWWWWww', 'wwWWWWww', 'ww....ww', 'wwwwwwww', 'wwwwwwww'] }),
    // ----- the Veggie Patch: rocks, which crack when a match is made right next to them -----
    // 13: a few rocks to try it on
    L({ moves: 16, types: 5, seed: 1313, how: 'rock', goals: [{ k: 'rock' }],
      map: ['........', '........', '.rr..rr.', '........', '........', '.rr..rr.', '........', '........'] }),
    // 14: a ring of rocks, and carrots
    L({ moves: 18, types: 5, seed: 1414, goals: [{ k: 'rock' }, { k: 't', t: 1, n: 24 }],
      map: ['........', '..r..r..', 'r......r', '...rr...', '........', 'r......r', '..r..r..', '........'] }),
    // 15: big rocks take two knocks
    L({ moves: 16, types: 5, seed: 1515, how: 'rock2', goals: [{ k: 'rock' }],
      map: ['........', '.R....R.', '........', '..R..R..', '........', '.R....R.', '........', '........'] }),
    // 16: a thick wall across the bed
    L({ moves: 18, types: 5, seed: 1616, goals: [{ k: 'rock' }],
      map: ['........', '........', '........', 'rrrrrrrr', 'RRRRRRRR', '........', '........', '........'] }),
    // 17: weeds inside the stones
    L({ moves: 22, types: 5, seed: 1717, goals: [{ k: 'weed' }, { k: 'rock' }],
      map: ['#......#', '........', '.R.rr.R.', '..wwww..', '.rwwwwr.', '..wwww..', '.R.rr.R.', '#......#'] }),
    // 18: two kinds to pick, stones in the way
    L({ moves: 20, types: 5, seed: 1818, goals: [{ k: 't', t: 3, n: 30 }, { k: 't', t: 0, n: 30 }],
      map: ['........', '.R....R.', '........', '..rRRr..', '..rRRr..', '........', '.R....R.', '........'] }),
    // 19: stepping stones
    L({ moves: 18, types: 5, seed: 1919, goals: [{ k: 'rock' }],
      map: ['........', 'R..R..R.', '........', '.R..R..R', '........', 'R..R..R.', '........', '.r..r..r'] }),
    // 20: a round bed with a stone heart
    L({ moves: 24, types: 5, seed: 2020, goals: [{ k: 'rock' }, { k: 'weed' }],
      map: ['##....##', '#..ww..#', '..wrrw..', '.wRRRRw.', '.wRRRRw.', '..wrrw..', '#..ww..#', '##....##'] }),
    // 21: grapes are back
    L({ moves: 24, types: 6, seed: 2121, goals: [{ k: 't', t: 5, n: 22 }, { k: 'rock' }],
      map: ['........', '........', 'rRr..rRr', '........', '........', 'rRr..rRr', '........', '........'] }),
    // 22: a weedy bed under a wall
    L({ moves: 24, types: 5, seed: 2222, goals: [{ k: 'rock' }, { k: 'weed' }],
      map: ['........', '........', '........', 'r.RRRR.r', 'wwwwwwww', 'wwwwwwww', 'wRwwwwRw', 'wwwwwwww'] }),
    // 23: the four corners
    L({ moves: 28, types: 5, seed: 2323, goals: [{ k: 'weed' }, { k: 'rock' }],
      map: ['ww....ww', 'wR....Rw', '...rr...', '..rRRr..', '..rRRr..', '...rr...', 'wR....Rw', 'ww....ww'] }),
    // 24: the big dig
    L({ moves: 32, types: 6, seed: 2424, goals: [{ k: 'rock' }, { k: 'weed' }],
      map: ['...ww...', '.R.ww.R.', '..wwww..', 'wwRwwRww', 'wwRwwRww', '..wwww..', '.R.ww.R.', '...ww...'] }),
  ];
  const PER_AREA = 12;
  LEVELS.forEach((l, i) => { l.n = i + 1; l.area = Math.floor(i / PER_AREA); });
  const api = { LEVELS, AREAS, PER_AREA };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SSLevels = api;
})(typeof self !== 'undefined' ? self : this);
