#!/usr/bin/env bash
# Builds Biscuit in both tools and leaves the game-ready .glb files, the .blend and the .bbmodel in biscuit/
set -e
cd "$(dirname "$0")"; B=${BLENDER_DIR:-$HOME/tools/blender}/blender; O=biscuit; TEAM='#ff5a5f'; T=$(mktemp -d)
node make-spec.js "$T"
"$B" -b --factory-startup --python-exit-code 1 --python build-blender.py -- "$T/runner-spec.json" "$T" | grep -E 'TRIS|Error' || true
NODE_PATH=$(npm root -g) node build-blockbench.mjs "$T/runner-spec.json" "$T"
node tidy-glb.mjs "$T/biscuit-blender.glb" $O/biscuit-blender.glb "$TEAM"; node tidy-glb.mjs "$T/biscuit-blockbench.glb" $O/biscuit-blockbench.glb "$TEAM"
cp "$T/biscuit.blend" "$T/biscuit.bbmodel" $O/; rm -r "$T"
