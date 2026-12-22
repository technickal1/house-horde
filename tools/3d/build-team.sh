#!/usr/bin/env bash
# Builds the Fence Hoppers team: Blockbench makes each runner from team.js, Blender rounds every corner a little, and the game gets one small file each plus one
# file of shared moves (fence-hoppers/models/). The Blockbench projects land in team/, ready to open and edit. ./build-team.sh [names] builds only those.
set -e
cd "$(dirname "$0")"; export B=${BLENDER_DIR:-$HOME/tools/blender}/blender T=$(mktemp -d); O=../../fence-hoppers/models; mkdir -p team
NAMES=${*:-$(node -e "global.window={};require('./team.js');console.log(Object.keys(window.TEAM).join(' '))")}
node make-spec.js "$T"; NODE_PATH=$(npm root -g) node build-blockbench.mjs "$T/runner-spec.json" "$T" $NAMES
one() { set -e; node tidy-glb.mjs "$T/$1-blockbench.glb" "$T/$1-sharp.glb" >/dev/null
  "$B" -b --factory-startup --python-exit-code 1 --python round-blocks.py -- "$T/$1-sharp.glb" "$T/$1-round.glb" > "$T/$1.log" 2>&1 || { cat "$T/$1.log"; exit 1; }
  mkdir -p "$T/fin"; node tidy-glb.mjs "$T/$1-round.glb" "$T/fin/$1.glb" >/dev/null; echo "$1 $(grep CUBES "$T/$1.log")"; }
export -f one; echo $NAMES | tr ' ' '\n' | xargs -P 4 -I{} bash -c 'one {}'
node pack-team.mjs $O $(for n in $NAMES; do echo "$T/fin/$n.glb"; done); for n in $NAMES; do cp "$T/$n.bbmodel" team/; done
if [ -n "$KEEP" ]; then mkdir -p "$KEEP"; cp "$T"/fin/*.glb "$KEEP"; fi; rm -r "$T"
