// Runs inside the Blockbench web app (window.S = runner-spec.json). Builds Biscuit from cubes, paints the pixel texture, keys the clips.
window.buildRunner = async () => {
  const S = window.S, U = 16, P = { ...S.palette };                       // Blockbench works in 16 units to the metre
  setupProject(Formats.free); Project.name = 'biscuit'; Project.model_identifier = 'biscuit';
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, rgb(v)]));
  // ---- groups are the bones ----
  // everything hangs off one still 'rig' group: Blockbench turns the root group into the skinned mesh, so the root itself must not be animated
  const rig = new Group({ name: 'rig', origin: [0, 0, 0] }).init();
  const G = {}; for (const [n, [pa, pv]] of Object.entries(S.bones)) { G[n] = new Group({ name: n, origin: pv.map(v => v * U) }).init(); G[n].addTo(pa ? G[pa] : rig); }
  // ---- cubes: [bone, name, centre, size (metres), painter, options] ----
  const FACES = { south: [0, 1], north: [0, 1], east: [2, 1], west: [2, 1], up: [0, 2], down: [0, 2] }, D = 2, isl = [], cubes = [];
  let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const cube = (bone, name, c, s, paint, o = {}) => { const g = o.grow || 0; cubes.push({ bone, name, from: c.map((v, i) => (v - s[i] / 2) * U), to: c.map((v, i) => (v + s[i] / 2) * U), s, paint: typeof paint === 'string' ? () => paint : paint, o }); };
  const fur = (f, x, y, i, j) => { // darker toward the back and the bottom, blended with a scatter of pixels
    if (f === 'south' || f === 'up' && y > .5) return 'fur'; if (f === 'down') return 'fur2';
    const t = f === 'north' ? .45 + y * .55 : f === 'up' ? .5 - y : (f === 'east' ? x : 1 - x) * .75, n = ((i * 5 + j * 3 + (i ^ j)) % 7) / 7 * .5 - .25;
    return t + n > .85 ? 'furDark' : t + n > .42 ? 'fur2' : 'fur';
  };
  C.fur2 = mix(C.fur, C.furDark, .45); C.capeIn = [205, 205, 205];
  // body and head. The face is painted, 14 x 12 pixels of it
  const face = [ // f fur, w white, k ink, b brow, c cheek
    'ffffffffffffff', 'ffbbbffffbbbff', 'ffffffffffffff', 'ffwwwffffwwwff', 'fwwwkffffwkwwf', 'fwwkkffffkkwwf', 'fwwkkffffkkwwf', 'ffwwwffffwwwff', 'fccffffffffccf', 'ffffffffffffff', 'ffffffffffffff', 'ffffffffffffff'];
  const K = { f: 'fur', w: 'white', k: 'ink', b: 'earTip', c: 'cheek' };
  cube('chest', 'chest', [0, .56, 0], [.25, .19, .20], (f, x, y, i, j) => f === 'south' && x > .2 && x < .8 && y > .45 ? 'cream' : fur(f, x, y, i, j));
  cube('hips', 'belly', [0, .36, 0], [.3125, .25, .25], (f, x, y, i, j) => f === 'south' && x > .14 && x < .86 && y < .8 ? 'cream' : fur(f, x, y, i, j));
  cube('head', 'head', [0, .845, 0], [.4375, .375, .375], (f, x, y, i, j) => f === 'south' ? K[face[j][i]] : fur(f, x, y, i, j));
  cube('head', 'muzzle', [0, .775, .205], [.1875, .125, .0625], (f, x, y, i, j) => f !== 'south' ? 'cream' : j === 1 ? (i === 2 || i === 3 ? 'white' : 'mouth') : j === 2 && i > 0 && i < 5 ? 'mouth' : 'cream');
  cube('head', 'nose', [0, .832, .235], [.0625, .045, .04], 'nose');
  cube('head', 'tuft', [0, 1.045, -.03], [.125, .05, .10], fur); cube('head', 'tuft tip', [0, 1.06, -.10], [.0625, .05, .08], 'fur2');
  for (const [L, s] of [['L', 1], ['R', -1]]) {
    const ear = (f, x, y, i, j, tip) => tip && y < .2 ? 'earTip' : f === 'south' && x > .2 && x < .8 ? 'pink' : (i + j * 2) % 5 ? 'fur' : 'fur2';
    cube('ear' + L + '1', 'ear base ' + L, [s * .10, 1.10, -.015], [.125, .21875, .0625], (f, x, y, i, j) => ear(f, x, y, i, j), { rot: [0, 0, -s * 9] });
    cube('ear' + L + '2', 'ear tip ' + L, [s * .134, 1.318, -.02], [.115, .25, .055], (f, x, y, i, j) => f === 'up' ? 'earTip' : ear(f, x, y, i, j, 1), { rot: [0, 0, -s * 9] });
    cube('arm' + L, 'upper arm ' + L, [s * .150, .55, 0], [.0875, .14, .0875], fur); cube('fore' + L, 'forearm ' + L, [s * .168, .46, 0], [.08, .09, .08], fur);
    cube('fore' + L, 'mitt ' + L, [s * .176, .385, .005], [.10, .10, .115], 'cream'); cube('fore' + L, 'thumb ' + L, [s * .165, .395, .072], [.045, .06, .04], 'cream');
    cube('leg' + L, 'thigh ' + L, [s * .086, .26, 0], [.125, .14, .14], fur); cube('shin' + L, 'shin ' + L, [s * .09, .175, 0], [.09, .07, .09], fur);
    cube('shin' + L, 'boot top ' + L, [s * .09, .105, -.005], [.12, .07, .125], 'boot' + L); cube('shin' + L, 'boot cuff ' + L, [s * .09, .150, -.005], [.14, .035, .145], 'cream');
    cube('foot' + L, 'boot ' + L, [s * .093, .058, .03], [.14, .07, .22], 'boot' + L); cube('foot' + L, 'sole ' + L, [s * .093, .0125, .032], [.15, .025, .24], 'sole');
  }
  cube('tail', 'tail', [0, .30, -.175], [.125, .125, .10], (f, x, y) => 'white'); cube('tail', 'tail fluff', [.01, .325, -.22], [.07, .07, .05], 'white');
  // the cape: three hinged panels in the player's colour, with cream stripes and a star on top
  const T = { tex: 'team' }, cape = (b, y, h, w, z, tilt) => cube(b, 'cape ' + b.slice(-1), [0, y, z], [w, h, .022], f => f === 'south' ? 'capeIn' : 'white', { ...T, rot: [tilt, 0, 0], piv: 1 });
  cube('chest', 'scarf', [0, .655, 0], [.235, .05, .225], 'white', T); cube('chest', 'knot', [0, .645, .12], [.065, .06, .04], 'white', T);
  for (const s of [1, -1]) cube('chest', 'knot tail ' + (s > 0 ? 'L' : 'R'), [s * .045, .60, .125], [.05, .075, .025], f => f === 'down' ? 'capeIn' : 'white', { ...T, rot: [0, 0, s * 28] });
  cape('cape1', .5925, .115, .26, -.118, 24); cape('cape2', .49, .11, .33, -.170, 16); cape('cape3', .39, .11, .39, -.198, 10);
  const star = ['...s...', '...s...', 'sssssss', '.sssss.', '..sss..', '.ss.ss.', '.s...s.'];
  cube('cape1', 'star', [0, .585, -.133], [.115, .115, 0], (f, x, y, i, j) => star[j][i] === 's' ? 'cream' : null, { rot: [24, 0, 0], only: ['north'], px: [7, 7], org: [0, .5925, -.118] });
  cube('cape2', 'stripe 1', [0, .462, -.170], [.334, .034, .027], 'cream', { rot: [16, 0, 0], org: [0, .49, -.170] }); cube('cape3', 'stripe 2', [0, .355, -.198], [.394, .040, .027], 'cream', { rot: [10, 0, 0], org: [0, .39, -.198] });

  // ---- paint every face on to two small pixel sheets; faces that come out identical share the same pixels ----
  const W = { body: 128, team: 32 }, sheet = {}, used = {};
  for (const k in W) { const c = document.createElement('canvas'); c.width = c.height = W[k]; sheet[k] = { c, g: c.getContext('2d'), x: 0, y: 0, h: 0 }; }
  const jobs = [];
  for (const q of cubes) for (const f of q.o.only || Object.keys(FACES)) {
    const [a, b] = FACES[f], w = q.o.px ? q.o.px[0] : Math.max(1, Math.round(q.s[a] * U * D)), h = q.o.px ? q.o.px[1] : Math.max(1, Math.round(q.s[b] * U * D)), px = [];
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const n = q.paint(f, (i + .5) / w, (j + .5) / h, i, j); if (!n) { px.push(0, 0, 0, 0); continue; }
      const flat = ['ink', 'mouth', 'white', 'nose'].includes(n) && f !== 'down', side = 'up down'.includes(f) ? 1 : 1.03 - .13 * (j + .5) / h, grain = flat ? 1 : 1 + ((i * 7 + j * 13 + (i * j) % 5) % 4 - 1.5) * .018;
      const k = (f === 'down' ? .74 : side) * grain; px.push(...C[n].map(v => Math.max(0, Math.min(255, Math.round(v * k)))), 255);
    }
    jobs.push({ q, f, w, h, px });
  }
  jobs.sort((a, b) => b.h - a.h || b.w - a.w);
  for (const J of jobs) {
    const t = J.q.o.tex || 'body', s = sheet[t], key = t + J.w + 'x' + J.h + J.px.join();
    if (!used[key]) { if (s.x + J.w > W[t]) { s.x = 0; s.y += s.h; s.h = 0; } if (s.y + J.h > W[t]) throw Error('sheet full ' + t); s.g.putImageData(new ImageData(new Uint8ClampedArray(J.px), J.w, J.h), s.x, s.y); used[key] = [s.x, s.y, s.x + J.w, s.y + J.h]; s.x += J.w; s.h = Math.max(s.h, J.h); }
    (J.q.uv ||= {})[J.f] = used[key];
  }
  const TX = {}; for (const k in W) { TX[k] = new Texture({ name: k }).fromDataURL(sheet[k].c.toDataURL()).add(false); }
  await new Promise(r => setTimeout(r, 600)); for (const k in W) { TX[k].uv_width = TX[k].uv_height = W[k]; TX[k].name = k; }
  for (const q of cubes) {
    const t = TX[q.o.tex || 'body'], mid = q.from.map((v, i) => (v + q.to[i]) / 2), faces = {};
    for (const f in FACES) faces[f] = q.uv[f] ? { uv: q.uv[f], texture: t.uuid } : { uv: [0, 0, 0, 0], texture: null };
    new Cube({ name: q.name, from: q.from, to: q.to, origin: q.o.org ? q.o.org.map(v => v * U) : mid, rotation: q.o.rot || [0, 0, 0], box_uv: false, autouv: 0, faces }).addTo(G[q.bone]).init();
  }
  Canvas.updateAll();
  // ---- the same keys as the Blender version ----
  Modes.options.animate.select();
  for (const [name, c] of Object.entries(S.clips)) {
    const a = new Animation({ name, length: c.len, loop: c.loop ? 'loop' : 'once', snapping: 60 }).add(false); a.select();
    for (const [ch, tracks] of [['rotation', c.rot], ['position', c.pos]]) for (const [b, keys] of Object.entries(tracks)) {
      const an = a.getBoneAnimator(G[b]), k = ch === 'position' ? U : 1;
      for (const [t, x, y, z] of keys) an.addKeyframe({ channel: ch, time: t, interpolation: 'catmullrom', data_points: [{ x: x * k, y: y * k, z: z * k }] });
    }
  }
  settings.animation_sample_rate.value = 30;
  return { cubes: Cube.all.length, groups: Group.all.length, clips: Animation.all.length, sheet: Object.fromEntries(Object.entries(sheet).map(([k, s]) => [k, s.y + s.h])) };
};
window.exportRunner = async () => {
  const b64 = b => { let s = ''; const u = new Uint8Array(b); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const glb = await Codecs.gltf.compile({ encoding: 'binary', scale: 16, embed_textures: true, armature: true, animations: true });
  return { glb: b64(glb), bbmodel: Codecs.project.compile() };
};
