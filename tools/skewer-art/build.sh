#!/usr/bin/env bash
# Rebuilds all of Skewer Crew's pictures: Blender models and renders every sprite (about 5 minutes), then they are packed into skewer-crew/art/.
#   ./build.sh                 everything
#   ./build.sh corn 'bear-*'   only these again (needs the renders of an earlier full run in $RENDERS)
# Needs Blender (tools/3d/setup.sh) and Python with Pillow and NumPy. No outside models are used.
set -e
cd "$(dirname "$0")"; B=${BLENDER_DIR:-$HOME/tools/blender}/blender; R=${RENDERS:-/tmp/skewer-renders}; mkdir -p "$R"
node -e "const A=require('../../skewer-crew/art.js');console.log(JSON.stringify({FOOD:A.FOOD_COLORS,SAUCE:A.SAUCE_COLORS,INK:A.INK}))" > "$R/colors.json"
"$B" -b --factory-startup --python-exit-code 1 --python render.py -- "$R/colors.json" "$R" "$@" > "$R/log.txt" 2>&1 || { tail -30 "$R/log.txt"; exit 1; }
grep -c SPRITE "$R/log.txt" | sed 's/$/ sprites rendered/'
export PYTHONDONTWRITEBYTECODE=1; python3 pack.py "$R" ../../skewer-crew/art "$R/colors.json"; python3 sheet.py "$R" "$R/sheet.png"
