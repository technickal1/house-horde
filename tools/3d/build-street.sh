#!/usr/bin/env bash
# Leap Street's models: Blockbench makes them from street.js, Blender rounds every corner a little, and the game gets one small file (leap-street/models.js).
# SET=fire (build-fire.sh) does the same for Fire Truck Crew. CORNERS says how the corners are rounded: radius, then round-blocks.py options.
# The Blockbench projects land in street/, ready to open and look at. KEEP=folder also keeps the .glb files.
set -e
cd "$(dirname "$0")"; export B=${BLENDER_DIR:-$HOME/tools/blender}/blender T=$(mktemp -d); SET=${SET:-street}; export SET OUT=${OUT:-../../leap-street/models.js}; mkdir -p $SET; export CORNERS=${CORNERS:-.018 one big=.2}
NODE_PATH=$(npm root -g) node build-street.mjs "$T/sharp"; mkdir -p "$T/round"; NAMES=$(node -p "Object.keys(require('./$SET.js')).join(' ')")
one() { "$B" -b --factory-startup --python-exit-code 1 --python round-blocks.py -- "$T/sharp/$1.glb" "$T/round/$1.glb" $CORNERS > "$T/$1.log" 2>&1 || { cat "$T/$1.log"; exit 1; }; echo "$1 $(grep CUBES "$T/$1.log")"; }
export -f one; echo $NAMES | tr ' ' '\n' | xargs -P 4 -I{} bash -c 'one {}'
node pack-street.mjs $OUT $(for n in $NAMES; do echo "$n=$T/round/$n.glb"; done); cp "$T"/sharp/*.bbmodel $SET/
if [ -n "$KEEP" ]; then mkdir -p "$KEEP"; cp -r "$T/sharp" "$T/round" "$KEEP"; fi; rm -r "$T"
