#!/bin/bash
# Fire Truck Crew's art: Blender makes the shapes (models.py), bakes light and shadow into textures (bake.py), and pack.py writes the game's files.
# About 15 minutes on 4 cores.  ./build.sh        a quick rough look:  SAMPLES=6 ./build.sh
set -e
cd "$(dirname "$0")"; B=${BLENDER_DIR:-$HOME/tools/blender}/blender; T=${KEEP:-$(mktemp -d)}; mkdir -p "$T"
for w in street1 street2 street3 cast; do "$B" -b --factory-startup --python-exit-code 1 --python bake.py -- "$T" $w ${SAMPLES:-48} > "$T/$w.log" 2>&1 & jobs="$jobs $!"; done
for j in $jobs; do wait $j || { tail -20 "$T"/*.log; exit 1; }; done
python3 pack.py "$T" ../../fire-truck-crew
