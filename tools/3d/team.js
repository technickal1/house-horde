// The Fence Hoppers team, one design each, for blockbench-page.js. Everyone shares the body, cape, bones and moves; this file holds what differs.
// Metres, Y up, facing +Z. The head is .4375 wide, .375 high and deep, centred on y .845, so its top is at 1.03 and its face at z .19.
//   colors   names used by the painters (fur, furDark, cream = tummy, plus any of its own)
//   face     14 x 12 pixels: f fur, w white, k ink, b brow, c cheek, m mouth, t cream, x = colors.mask
//   feet     boots (default), bird or claw.   bones: pivots that move.   head/tail(q): the parts, built with q.cube(bone, name, centre, size, paint, options)
//   hat      where a hat goes in the game: [height, forward, size]
const eyes = ['ffffffffffffff', 'ffbbbffffbbbff', 'ffffffffffffff', 'ffwwwffffwwwff', 'fwwwkffffkwwwf', 'fwwkkffffkkwwf', 'fwwkkffffkkwwf', 'ffwwwffffwwwff', 'fccffffffffccf', 'ffffffffffffff', 'ffffffffffffff', 'ffffffffffffff'];
const face = o => eyes.map((r, j) => o[j] || r), LR = [['L', 1], ['R', -1]];
const spots = (list, r) => (x, y) => list.some(([a, b]) => Math.hypot(x - a, y - b) < r);
const muzzle = (q, paint, size = [.1875, .125, .0625], y = .775) => { const z = .1875 + size[2] / 2 - .012; q.cube('head', 'muzzle', [0, y, z], size, paint); return z + size[2] / 2; };
const smile = (skin, flat = 'white') => (f, x, y, i, j) => f !== 'south' ? skin : j === 1 ? (i === 2 || i === 3 ? flat : 'mouth') : j === 2 && i > 0 && i < 5 ? 'mouth' : skin;
const nose = (q, z, name = 'ink', w = .0625, y = .832) => q.cube('head', 'nose', [0, y, z], [w, .045, .04], name);

window.TEAM = {
  biscuit: {
    colors: { fur: '#e2b27c', furDark: '#b57f4d', cream: '#fff0d6', brow: '#6b452c', cheek: '#f2a07e', bootL: '#ffc72e', bootR: '#5dbb63', earTip: '#6b452c' }, face: eyes, hat: [1.03, -.02, .86],
    head(q) {
      muzzle(q, smile('cream')); q.cube('head', 'nose', [0, .832, .235], [.0625, .045, .04], 'nose');
      q.cube('head', 'tuft', [0, 1.045, -.03], [.125, .05, .10], q.fur); q.cube('head', 'tuft tip', [0, 1.06, -.10], [.0625, .05, .08], 'fur2');
      const ear = (f, x, y, i, j, tip) => tip && y < .2 ? 'earTip' : f === 'south' && x > .2 && x < .8 ? 'pink' : (i + j * 2) % 5 ? 'fur' : 'fur2';
      for (const [L, s] of LR) {
        q.cube('ear' + L + '1', 'ear base ' + L, [s * .10, 1.10, -.015], [.125, .21875, .0625], (f, x, y, i, j) => ear(f, x, y, i, j), { rot: [0, 0, -s * 9] });
        q.cube('ear' + L + '2', 'ear tip ' + L, [s * .134, 1.318, -.02], [.115, .25, .055], (f, x, y, i, j) => f === 'up' ? 'earTip' : ear(f, x, y, i, j, 1), { rot: [0, 0, -s * 9] });
      }
    },
    tail(q) { q.cube('tail', 'tail', [0, .30, -.175], [.125, .125, .10], 'white'); q.cube('tail', 'tail fluff', [.01, .325, -.22], [.07, .07, .05], 'white'); },
  },
  pogo: {
    colors: { fur: '#6cc93f', furDark: '#3f9328', cream: '#f3f7a6', cheek: '#ff9d9d', bootL: '#ffc72e', bootR: '#ffc72e', cuff: '#ffffff' }, hat: [1.03, -.06, .84],
    face: ['ffffffffffffff', 'ffffffffffffff', 'ffffffffffffff', 'fffffkffkfffff', 'ffffffffffffff', 'fkffffffffffkf', 'ccmttttttttmcc', 'ccmmmmmmmmmmcc', 'tttmmppppmmttt', 'ttttmmmmmmtttt', 'tttttttttttttt', 'tttttttttttttt'],
    back: spots([[.25, .3], [.7, .22], [.52, .62], [.85, .7], [.12, .75]], .13),
    head(q) {
      for (const [L, s] of LR) q.cube('head', 'eye ' + L, [s * .14, 1.05, .085], [.15625, .15625, .15625], (f, x, y, i, j) => f !== 'south' ? q.fur(f, x, y, i, j) : i === 0 || i === 4 || j === 0 ? 'fur' : (s > 0 ? i < 3 : i > 1) && j > 1 ? 'ink' : 'white');
    },
  },
  maple: {
    colors: { fur: '#f07a2a', furDark: '#bb4f16', cream: '#fff0e0', brow: '#8a3510', cheek: '#ffb38a', hand: '#4a2c26', bootL: '#4a2c26', bootR: '#4a2c26', cuff: '#fff0e0', sock: '#4a2c26' }, hat: [1.03, 0, .84],
    face: face({ 7: 'tfwwwffffwwwft', 8: 'ttffffffffffttt'.slice(0, 14), 9: 'tttffffffffttt', 10: 'ttttffffffttttt'.slice(0, 14), 11: 'tttttttttttttt' }), bones: { earL1: [.14, 1.02, 0], earR1: [-.14, 1.02, 0], tail: [0, .30, -.12] },
    head(q) {
      const z = muzzle(q, (f, x, y) => f === 'up' ? 'fur' : f === 'south' && y > .5 && y < .75 && x > .2 && x < .8 ? 'mouth' : 'cream', [.15625, .11, .125], .765); nose(q, z, 'ink', .0625, .81);
      for (const [L, s] of LR) { const b = 'ear' + L + '1', In = (f, x) => f === 'south' && x > .2 && x < .8 ? 'cream' : 'fur';
        q.cube(b, 'ear base ' + L, [s * .135, 1.075, 0], [.14, .11, .0625], In, { rot: [0, 0, -s * 8] }); q.cube(b, 'ear tip ' + L, [s * .15, 1.165, 0], [.08, .09, .055], (f, x, y) => y < .62 || f === 'up' ? 'sock' : 'fur2', { rot: [0, 0, -s * 8] }); }
    },
    tail(q) { q.cube('tail', 'tail root', [0, .29, -.17], [.10, .10, .12], q.fur, { rot: [8, 0, 0] }); q.cube('tail', 'tail', [0, .265, -.32], [.19, .18, .22], q.fur, { rot: [8, 0, 0] }); q.cube('tail', 'tail tip', [0, .245, -.47], [.135, .13, .13], 'cream', { rot: [8, 0, 0] }); },
  },
  nugget: {
    colors: { fur: '#fff3e0', furDark: '#efd9b4', cream: '#ffffff', brow: '#c98f4a', cheek: '#ffb3a0', comb: '#e8404a', beak: '#ffa02e', beak2: '#e07f18', foot: '#ffa02e' }, feet: 'bird', face: eyes, hat: [1.04, 0, .9],
    head(q) {
      q.cube('head', 'beak', [0, .825, .225], [.11, .06, .10], (f, x, y) => 'beak'); q.cube('head', 'beak below', [0, .78, .212], [.09, .035, .07], 'beak2'); q.cube('head', 'wattle', [0, .725, .205], [.07, .08, .04], 'comb');
      q.cube('head', 'comb front', [0, 1.06, .09], [.055, .08, .09], 'comb'); q.cube('head', 'comb middle', [0, 1.08, -.01], [.055, .125, .09], 'comb'); q.cube('head', 'comb back', [0, 1.055, -.11], [.055, .09, .09], 'comb');
    },
    tail(q) { for (const [n, x, z, h] of [['middle', 0, 0, .22], ['left', .06, 26, .19], ['right', -.06, -26, .19]]) q.cube('tail', 'tail ' + n, [x, .345, -.215], [.06, h, .11], (f, a, y) => y < .3 ? 'furDark' : n === 'middle' ? 'fur' : 'cream', { rot: [-48, 0, -z] }); },
    arms(q) { for (const [L, s] of LR) q.cube('fore' + L, 'wing ' + L, [s * .195, .44, -.045], [.035, .17, .15], (f, x, y) => y > .7 ? 'furDark' : 'fur'); },
  },
  pockets: {
    colors: { fur: '#9298ac', furDark: '#6a7088', cream: '#e6e9f2', mask: '#373b4d', brow: '#e6e9f2', cheek: '#9298ac', hand: '#4d5268', limb: '#5e647a', limb2: '#4d5268', bootL: '#ff9a3d', bootR: '#ff9a3d', cuff: '#ffffff' }, hat: [1.03, 0, .86], bones: { earL1: [.15, 1.01, 0], earR1: [-.15, 1.01, 0], tail: [0, .29, -.12] },
    face: ['fffffxxxxfffff', 'ffffffxxffffff', 'fbbbbfxxfbbbbf', 'xxwwwxxxxwwwxx', 'xwwwkxxxxkwwwx', 'xwwkkxxxxkkwwx', 'xwwkkxxxxkkwwx', 'xxwwwxxxxwwwxx', 'fxxxxttttxxxxf', 'bbbffttttffbbb', 'bbbbttttttbbbb', 'ffbbbttttbbbff'],
    head(q) {
      const z = muzzle(q, smile('cream')); nose(q, z);
      for (const [L, s] of LR) q.cube('ear' + L + '1', 'ear ' + L, [s * .155, 1.06, 0], [.135, .12, .0625], (f, x, y) => y < .26 || f === 'up' ? 'cream' : f === 'south' && x > .2 && x < .8 ? 'mask' : 'fur2', { rot: [0, 0, -s * 14] });
    },
    tail(q) { for (let k = 0; k < 5; k++) { const w = [.12, .155, .165, .15, .11][k]; q.cube('tail', 'tail ring ' + (k + 1), [0, .285 - .012 * k + (k > 2 ? (k - 2) * .02 : 0), -.165 - k * .083], [w, w, .083], k % 2 ? 'mask' : 'fur'); } },
  },
  thistle: {
    colors: { fur: '#dcab7a', furDark: '#b98553', cream: '#ffe6c8', brow: '#6b4630', cheek: '#ff9d9d', quill: '#6b4630', quill2: '#8a5c3e', quill3: '#c99a68', bootL: '#6cc93f', bootR: '#6cc93f', cuff: '#ffe6c8' }, hat: [1.09, -.03, .98], face: face({ 0: 'qqqqfqqqqfqqqq', 1: 'qfbbbffffbbbfq' }), bones: { earL1: [.215, .98, .12], earR1: [-.215, .98, .12] },
    head(q) {
      const coat = (f, x, y, i, j) => ['quill', 'quill2', 'quill', 'quill3', 'quill', 'quill2'][(i * 2 + j * 3 + (j % 2)) % 6];
      q.cube('head', 'quills', [0, .875, -.075], [.50, .42, .27], coat);
      const spike = (x, y, z, rx, rz = 0, s = 1) => q.cube('head', 'spike', [x, y, z], [.06 * s, .06 * s, .13 * s], (f) => f === 'north' ? 'quill3' : 'quill2', { rot: [rx, rz, 0] });
      for (const x of [-.17, 0, .17]) { spike(x, 1.075, -.02, -50); spike(x, .99, -.215, -14); spike(x, .79, -.225, 10); } for (const x of [-.085, .085]) { spike(x, 1.065, -.15, -34); spike(x, .89, -.235, 0); spike(x, 1.07, .055, -62, 0, .85); }
      for (const s of [1, -1]) for (const y of [.98, .84]) spike(s * .25, y, -.09, 0, s * 52);
      muzzle(q, (f, x, y, i, j) => f === 'south' && j === 3 ? 'mouth' : f === 'up' ? 'fur' : 'cream', [.14, .10, .10], .765); nose(q, .285, 'ink', .07, .80);
      for (const [L, s] of LR) q.cube('ear' + L + '1', 'ear ' + L, [s * .215, .99, .115], [.09, .10, .05], (f, x, y) => f === 'south' && x > .25 && x < .75 && y > .2 ? 'pink' : 'fur');
    },
    tail(q) { q.cube('tail', 'tail', [0, .28, -.165], [.09, .08, .09], 'quill2'); },
  },
  puddles: {
    colors: { fur: '#3f9a70', furDark: '#276b4c', cream: '#f6efe4', brow: '#1e5a3e', cheek: '#4fae82', coat: '#d9c8b0', coat2: '#a98a6a', bill: '#ffc72e', bill2: '#e89a1c', foot: '#ff9a2e', limb: '#a98a6a', limb2: '#8d6f52', hand: '#f6efe4', wing: '#3d6fd8' }, feet: 'bird', coat: 1, hat: [1.03, 0, .9], collar: 'cream',
    face: face({ 10: 'ffffffffffffff', 11: 'tttttttttttttt' }),
    head(q) { q.cube('head', 'bill', [0, .80, .255], [.22, .05, .16], 'bill'); q.cube('head', 'bill below', [0, .762, .24], [.17, .03, .13], 'bill2'); q.cube('head', 'curl', [0, 1.05, -.10], [.06, .06, .10], 'fur2', { rot: [-24, 0, 0] }); q.cube('head', 'curl tip', [0, 1.085, -.155], [.045, .05, .06], 'fur', { rot: [-50, 0, 0] }); },
    tail(q) { q.cube('tail', 'tail', [0, .315, -.19], [.16, .07, .14], 'cream', { rot: [-30, 0, 0] }); q.cube('tail', 'tail tip', [0, .375, -.255], [.09, .05, .08], 'furDark', { rot: [-52, 0, 0] }); },
    arms(q) { for (const [L, s] of LR) q.cube('fore' + L, 'wing ' + L, [s * .195, .44, -.045], [.035, .17, .15], (f, x, y) => y > .82 ? 'cream' : y > .55 ? 'wing' : 'coat2'); },
  },
  clover: {
    colors: { fur: '#f4eee2', furDark: '#ddd1ba', cream: '#ffffff', brow: '#a98a6a', cheek: '#ffb9a8', horn: '#b08d5c', horn2: '#8f6f44', patch: '#b98a5e', hoof: '#5a4a44', bootL: '#3d8bff', bootR: '#3d8bff', beard: '#dccfb6' }, hat: [1.04, .05, .84], bones: { earL1: [.21, .96, 0], earR1: [-.21, .96, 0], tail: [0, .33, -.12] },
    face: face({ 0: 'ppppffffffffff', 1: 'ppbbbffffbbbff', 2: 'ppppffffffffff', 3: 'pfwwwffffwwwff', 4: 'fwwwwffffwwwwf', 5: 'fwkkkffffkkkwf', 6: 'fwkkkffffkkkwf', 7: 'ffwwwffffwwwff' }), back: (x, y) => x > .55 && y < .55 && x + y < 1.45 || x < .3 && y > .7,
    head(q) {
      muzzle(q, smile('cream'), [.1875, .125, .075]); q.cube('head', 'nose', [0, .832, .25], [.075, .04, .035], 'nose'); q.cube('head', 'beard', [0, .672, .20], [.08, .09, .05], 'beard'); q.cube('head', 'beard tip', [0, .62, .205], [.045, .05, .035], 'beard');
      q.cube('head', 'forelock', [0, 1.04, .10], [.15, .05, .10], 'cream');
      for (const [L, s] of LR) {
        q.cube('head', 'horn ' + L, [s * .10, 1.085, -.03], [.07, .13, .07], (f, x, y, i, j) => j % 2 ? 'horn2' : 'horn', { rot: [-22, 0, -s * 8] }); q.cube('head', 'horn tip ' + L, [s * .118, 1.175, -.085], [.05, .11, .05], (f, x, y, i, j) => j % 2 ? 'horn2' : 'horn', { rot: [-50, 0, -s * 8] });
        q.cube('ear' + L + '1', 'ear ' + L, [s * .285, .935, 0], [.17, .055, .09], (f, x, y) => f === 'south' || f === 'down' ? 'pink' : L === 'R' ? 'patch' : 'fur', { rot: [0, 0, -s * 22] });
      }
    },
    tail(q) { q.cube('tail', 'tail', [0, .35, -.175], [.08, .07, .13], q.fur, { rot: [-38, 0, 0] }); },
  },
  mochi: {
    colors: { fur: '#fbfbfb', furDark: '#dfe2ec', cream: '#ffffff', mask: '#2f2b3a', brow: '#fbfbfb', cheek: '#ffc2cc', hand: '#2f2b3a', limb: '#3a3547', limb2: '#2f2b3a', coat: '#3a3547', coat2: '#2f2b3a', bootL: '#ff8fc0', bootR: '#ff8fc0', cuff: '#ffffff' }, hat: [1.03, 0, .9], coat: 'chest', bones: { earL1: [.155, 1.0, 0], earR1: [-.155, 1.0, 0] },
    face: ['ffffffffffffff', 'ffffffffffffff', 'fffxxffffxxfff', 'ffxxxxffxxxxff', 'fxwwkxffxkwwxf', 'fxwkkxffxkkwxf', 'xxwkkxffxkkwxx', 'xxxwxxffxxwxxx', 'fxxxxffffxxxxf', 'cccffffffffccc', 'fccffffffffccf', 'ffffffffffffff'],
    head(q) { const z = muzzle(q, smile('white', 'mouth'), [.1875, .11, .05], .765); nose(q, z, 'ink', .075, .815); for (const [L, s] of LR) q.cube('ear' + L + '1', 'ear ' + L, [s * .165, 1.05, -.01], [.14, .12, .07], 'mask', { rot: [0, 0, -s * 18] }); },
    tail(q) { q.cube('tail', 'tail', [0, .29, -.165], [.11, .11, .09], 'mask'); },
  },
  rumble: {
    colors: { fur: '#45b5b0', furDark: '#26807d', cream: '#f6efc4', brow: '#1f6b69', cheek: '#7fd6c4', spike: '#ff9a2e', spike2: '#e87a14', claw: '#fff6dc', hand: '#3aa39e' }, feet: 'claw', hat: [1.05, .05, .92], back: spots([[.2, .28], [.8, .35], [.28, .72], [.76, .78]], .1), bones: { tail: [0, .31, -.11] },
    face: face({}),
    head(q) {
      q.cube('head', 'snout', [0, .79, .245], [.28, .11, .14], (f, x, y, i, j) => f === 'south' && j === 1 && (i === 2 || i === 6) ? 'ink' : q.fur(f, x, y, i, j)); q.cube('head', 'jaw', [0, .712, .235], [.25, .055, .12], (f, x, y) => f === 'south' && y < .5 ? 'mouth' : 'cream');
      for (const s of [1, -1]) { q.cube('head', 'tooth', [s * .085, .728, .30], [.03, .035, .025], 'white'); }
      for (const [y, z, w, a] of [[1.045, .06, .10, 45], [1.055, -.07, .125, 45], [.98, -.195, .12, 20], [.82, -.20, .10, 45]]) q.cube('head', 'spike', [0, y, z], [.05, w, w], (f, x, v) => 'spike', { rot: [a, 0, 0] });
    },
    tail(q) { [[.23, .20, .15, .30, -.185], [.18, .16, .15, .275, -.315], [.13, .12, .15, .26, -.44], [.08, .075, .13, .262, -.56]].forEach(([w, h, d, y, z], k) => { q.cube('tail', 'tail ' + (k + 1), [0, y, z], [w, h, d], (f, x, v, i, j) => f === 'down' ? 'cream' : q.fur(f, x, v, i, j)); if (k < 3) q.cube('tail', 'tail spike ' + (k + 1), [0, y + h / 2, z], [.045, .085 - k * .015, .085 - k * .015], 'spike', { rot: [45, 0, 0] }); }); },
  },
  twinkle: {
    colors: { fur: '#fffaf5', furDark: '#e8dcf0', cream: '#ffffff', brow: '#c79ad6', cheek: '#ffb3d4', snout: '#fff0f4', nostril: '#e0a3b8', horn: '#ffc83d', horn2: '#f0a51c', r1: '#ff5a5f', r2: '#ff9a3d', r3: '#ffd23d', r4: '#4ccf6a', r5: '#3d8bff', r6: '#9a6bff', bootL: '#b79bff', bootR: '#b79bff', cuff: '#ffffff' }, hat: [1.05, -.02, .86], bones: { earL1: [.14, 1.02, 0], earR1: [-.14, 1.02, 0], tail: [0, .34, -.12] },
    face: face({}),
    head(q) {
      muzzle(q, (f, x, y, i, j) => f === 'south' && j === 1 && (i === 1 || i === 5) ? 'nostril' : f === 'south' && j === 3 && i > 1 && i < 5 ? 'mouth' : 'snout', [.19, .12, .10], .765);
      q.cube('head', 'forelock', [-.05, 1.0, .185], [.125, .10, .05], 'r1', { rot: [0, 0, -14] }); q.cube('head', 'forelock tip', [-.105, .935, .195], [.075, .10, .04], 'r2', { rot: [0, 0, -24] });
      q.cube('head', 'horn', [0, 1.075, .115], [.075, .11, .075], (f, x, y, i, j) => j % 2 ? 'horn2' : 'horn', { rot: [18, 0, 0] }); q.cube('head', 'horn tip', [0, 1.175, .147], [.045, .11, .045], (f, x, y, i, j) => j % 2 ? 'horn2' : 'horn', { rot: [18, 0, 0] });
      for (const [L, s] of LR) q.cube('ear' + L + '1', 'ear ' + L, [s * .15, 1.065, 0], [.08, .12, .055], (f, x, y) => f === 'south' && x > .2 && x < .8 && y > .2 ? 'pink' : 'fur', { rot: [0, 0, -s * 10] });
      [[.035, 1.05, .03, 0], [-.03, 1.065, -.06, 0], [.03, 1.045, -.155, 30], [-.03, .965, -.21, 0], [.03, .865, -.22, 0], [-.025, .765, -.215, 0]].forEach(([x, y, z, a], k) => q.cube('head', 'mane ' + (k + 1), [x, y, z], [.15, .115, .115], 'r' + (k + 1), { rot: [a, 0, 0] }));
    },
    tail(q) { const bow = (f, x) => 'r' + (1 + Math.min(5, Math.floor((f === 'east' ? .99 : f === 'west' ? 0 : x) * 6))); q.cube('tail', 'tail', [0, .325, -.20], [.1875, .09, .16], bow, { rot: [28, 0, 0] }); q.cube('tail', 'tail end', [0, .235, -.315], [.1875, .085, .19], bow, { rot: [52, 0, 0] }); },
  },
};
