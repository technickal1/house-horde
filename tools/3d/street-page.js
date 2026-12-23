// Runs inside the Blockbench web app (window.STREET = street.js). Builds one model from blocks, each side painted from one little sheet of plain colours.
window.buildStreet = name => {
  const U = 16, blocks = STREET[name], cols = [...new Set(blocks.map(b => b[6]))], mark = { paint: '#ff00ff', paint2: '#b400b4' }, N = 16; // 16 units to the metre
  setupProject(Formats.free); Project.name = Project.model_identifier = name;
  const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); cols.forEach((v, i) => { g.fillStyle = mark[v] || v; g.fillRect(i % 8 * 2, (i >> 3) * 2, 2, 2); });
  const t = new Texture({ name: 'street' }).fromDataURL(c.toDataURL()).add(false);
  const rig = new Group({ name: 'rig', origin: [0, 0, 0] }).init(), body = new Group({ name: 'body', origin: [0, 0, 0] }).init(); body.addTo(rig);
  return new Promise(r => setTimeout(r, 400)).then(() => {
    t.uv_width = t.uv_height = N;
    blocks.forEach(([x, y, z, w, h, d, col, rot], k) => {
      const i = cols.indexOf(col), u = i % 8 * 2, v = (i >> 3) * 2, faces = {}; for (const f of ['north', 'south', 'east', 'west', 'up', 'down']) faces[f] = { uv: [u, v, u + 2, v + 2], texture: t.uuid };
      new Cube({ name: 'block ' + (k + 1), from: [x - w / 2, y - h / 2, z - d / 2].map(q => q * U), to: [x + w / 2, y + h / 2, z + d / 2].map(q => q * U), origin: [x, y, z].map(q => q * U), rotation: rot || [0, 0, 0], box_uv: false, autouv: 0, faces }).addTo(body).init();
    });
    Canvas.updateAll(); return { blocks: Cube.all.length, colours: cols.length };
  });
};
