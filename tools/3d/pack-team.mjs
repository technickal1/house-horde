// node pack-team.mjs outdir a.glb b.glb ... : the whole team shares one set of moves. Writes outdir/moves.glb (the clips, from the first file) and every runner
// without its clips. Bones are matched by name in the game, so only turns are kept, plus the hips' bob: a runner's own proportions stay its own.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions'; import { prune, dedup } from '@gltf-transform/functions'; import fs from 'fs'; import path from 'path';
const [out, ...files] = process.argv.slice(2), io = new NodeIO().registerExtensions(ALL_EXTENSIONS); let sum = 0;
for (const [k, f] of files.entries()) {
  const names = R => R.listAnimations().map(a => a.getName()).join();
  if (!k) {
    const d = await io.read(f), R = d.getRoot(); for (const n of R.listNodes()) { n.setMesh(null); n.setSkin(null); } for (const q of [...R.listMeshes(), ...R.listSkins()]) q.dispose();
    for (const a of R.listAnimations()) for (const c of a.listChannels()) if (c.getTargetPath() !== 'rotation' && !(c.getTargetPath() === 'translation' && c.getTargetNode().getName() === 'hips')) { c.getSampler()?.dispose(); c.dispose(); }
    await d.transform(prune({ keepLeaves: true }), dedup()); await io.write(out + '/moves.glb', d); console.log('moves', names(R), fs.statSync(out + '/moves.glb').size);
  }
  const d = await io.read(f), R = d.getRoot(), to = out + '/' + path.basename(f); for (const a of R.listAnimations()) { for (const c of a.listChannels()) c.dispose(); for (const s of a.listSamplers()) s.dispose(); a.dispose(); }
  await d.transform(prune({ keepLeaves: true, keepAttributes: true })); await io.write(to, d); const n = R.listMeshes().flatMap(m => m.listPrimitives()).reduce((t, p) => t + p.getIndices().getCount() / 3, 0), z = fs.statSync(to).size; sum += z; console.log(path.basename(f), n, 'triangles', z, 'bones', R.listSkins()[0].listJoints().length);
}
console.log('total', sum);
