// Sprout Swap levels. Map letters: . plain  # hole  w weed  W double weed  r rock  R big rock  m mud  v vine
// Goals: {k:'weed'} pull every weed, {k:'t', t, n} collect n pieces of type t (0 strawberry, 1 carrot,
// 2 sunflower, 3 leaf, 4 raindrop, 5 grapes), {k:'rock'}, {k:'mud'}, {k:'vine'}, {k:'acorn', n}.
// Moves are tuned with tools/sprout-sim.mjs (a bot that plays each level many times).
(function (root) {
  const AREAS = [
    { name: 'Front Yard', sky: '#8fd3ff', grass: '#6cc24a' },
  ];
  const L = (o) => o;
  const LEVELS = [
    // 1: learn to swap
    L({ moves: 20, types: 5, seed: 101, goals: [{ k: 't', t: 2, n: 12 }],
      map: ['........', '........', '........', '........', '........', '........', '........', '........'] }),
    // 2: first weeds, in the middle
    L({ moves: 18, types: 5, seed: 202, goals: [{ k: 'weed' }],
      map: ['........', '........', '..wwww..', '..wwww..', '..wwww..', '..wwww..', '........', '........'] }),
    // 3: two kinds to collect
    L({ moves: 20, types: 5, seed: 303, goals: [{ k: 't', t: 3, n: 18 }, { k: 't', t: 4, n: 18 }],
      map: ['........', '........', '........', '........', '........', '........', '........', '........'] }),
    // 4: a weed cross
    L({ moves: 22, types: 5, seed: 404, goals: [{ k: 'weed' }],
      map: ['...ww...', '...ww...', '...ww...', 'wwwwwwww', 'wwwwwwww', '...ww...', '...ww...', '...ww...'] }),
    // 5: corners cut, weeds along the bottom
    L({ moves: 22, types: 5, seed: 505, goals: [{ k: 'weed' }],
      map: ['#......#', '........', '........', '........', '........', 'wwwwwwww', 'wwwwwwww', '#wwwwww#'] }),
    // 6: lots of berries and carrots
    L({ moves: 22, types: 5, seed: 606, goals: [{ k: 't', t: 0, n: 30 }, { k: 't', t: 1, n: 30 }],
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
    L({ moves: 28, types: 5, seed: 1010, goals: [{ k: 'weed' }, { k: 't', t: 2, n: 15 }],
      map: ['WwwwwwwW', 'w......w', 'w......w', 'w......w', 'w......w', 'w......w', 'w......w', 'WwwwwwwW'] }),
    // 11: grapes join the garden
    L({ moves: 28, types: 6, seed: 1111, goals: [{ k: 'weed' }, { k: 't', t: 5, n: 15 }],
      map: ['#......#', '........', 'ww....ww', 'wwwwwwww', 'wwwwwwww', 'ww....ww', '........', '#......#'] }),
    // 12: the big weed-out
    L({ moves: 36, types: 6, seed: 1212, goals: [{ k: 'weed' }],
      map: ['wwwwwwww', 'wwwwwwww', 'ww....ww', 'wwWWWWww', 'wwWWWWww', 'ww....ww', 'wwwwwwww', 'wwwwwwww'] }),
  ];
  LEVELS.forEach((l, i) => { l.n = i + 1; l.area = 0; });
  const api = { LEVELS, AREAS };
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SSLevels = api;
})(typeof self !== 'undefined' ? self : this);
