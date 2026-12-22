#!/usr/bin/env bash
# Builds Biscuit in both tools and leaves the game-ready .glb files, the .blend and the .bbmodel in biscuit/
set -e
cd "$(dirname "$0")"; B=${BLENDER_DIR:-$HOME/tools/blender}/blender; O=biscuit; TEAM='#ff5a5f'; T=$(mktemp -d)
node make-spec.js "$T"
for v in full light; do "$B" -b --factory-startup --python-exit-code 1 --python build-blender.py -- "$T/runner-spec.json" "$T" $v | grep -E 'TRIS|Error' || true; done
NODE_PATH=$(npm root -g) node build-blockbench.mjs "$T/runner-spec.json" "$T" biscuit
node tidy-glb.mjs "$T/biscuit-blender.glb" $O/biscuit-blender.glb "$TEAM"; node tidy-glb.mjs "$T/biscuit-blender-light.glb" $O/biscuit-blender-light.glb "$TEAM"
node tidy-glb.mjs "$T/biscuit-blockbench.glb" $O/biscuit-blockbench.glb "$TEAM"
for v in rounded:.018 soft:soft; do n=biscuit-${v%:*}
  "$B" -b --factory-startup --python-exit-code 1 --python round-blocks.py -- $O/biscuit-blockbench.glb "$T/$n.glb" "$T/$n.blend" ${v#*:} | grep -E 'CUBES|TRIS|Error' || true
  node tidy-glb.mjs "$T/$n.glb" $O/$n.glb "$TEAM"; done
cp "$T/biscuit.blend" "$T/biscuit-light.blend" "$T/biscuit-rounded.blend" "$T/biscuit-soft.blend" "$T/biscuit.bbmodel" $O/; rm -r "$T"
