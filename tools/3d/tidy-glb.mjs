// node tidy-glb.mjs in.glb out.glb '#ff5a5f' : same clean-up for either tool. Names materials after their texture, joins pieces that share a
// material (one draw call each), drops keys that a straight line already gives, and packs normals and colours smaller. No decoder needed in the game.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { dedup, prune, resample, quantize, joinPrimitives } from '@gltf-transform/functions';
import fs from 'fs';
const [src, dst, team] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS), d = await io.read(src), R = d.getRoot();
const raw = fs.readFileSync(src), J = JSON.parse(raw.subarray(20, 20 + raw.readUInt32LE(12))); // Blockbench names its textures, not its materials
R.listMaterials().forEach((m, i) => {
  const t = J.materials[i].pbrMetallicRoughness?.baseColorTexture; if (!m.getName() && t) m.setName(J.textures[t.index].name); m.setDoubleSided(false); if (m.getName() !== 'body') m.setAlphaMode('OPAQUE');
  if (m.getName() === 'team' && team) { const c = [1, 3, 5].map(i => parseInt(team.slice(i, i + 2), 16) / 255).map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); m.setBaseColorFactor([...c, 1]); }
});
await d.transform(dedup());
for (const me of R.listMeshes()) { const by = new Map(); for (const p of me.listPrimitives()) { const k = p.getMaterial(); by.set(k, [...(by.get(k) || []), p]); } for (const ps of by.values()) if (ps.length > 1) { const j = joinPrimitives(ps); ps.forEach(p => me.removePrimitive(p)); me.addPrimitive(j); } }
await d.transform(resample({ tolerance: 1e-4 }), dedup(), quantize({ pattern: /^(NORMAL|COLOR|WEIGHTS|JOINTS)/ }), prune({ keepAttributes: true }));
await io.write(dst, d);
const tris = R.listMeshes().flatMap(m => m.listPrimitives()).reduce((n, p) => n + p.getIndices().getCount() / 3, 0);
console.log(dst, { tris, pieces: R.listMeshes().flatMap(m => m.listPrimitives()).length, materials: R.listMaterials().map(m => m.getName()), bones: R.listSkins()[0]?.listJoints().length, clips: R.listAnimations().map(a => a.getName()).join(' ') });
