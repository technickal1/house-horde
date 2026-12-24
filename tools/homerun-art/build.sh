#!/usr/bin/env bash
# Rebuilds all of Home Run Crew's pictures: Blender models and renders every sprite and both fields (about 4 minutes), then they are packed into home-run-crew/art/.
#   ./build.sh                 everything
#   ./build.sh 'bat*' wide     only these again (needs the renders of an earlier full run in $RENDERS)
# Needs Blender (tools/3d/setup.sh) and Python with Pillow and NumPy. No outside models are used.
set -e
cd "$(dirname "$0")"; B=${BLENDER_DIR:-$HOME/tools/blender}/blender; R=${RENDERS:-/tmp/homerun-renders}; mkdir -p "$R"
node -e "const s=require('fs').readFileSync('../../home-run-crew/rules.js','utf8');console.log(JSON.stringify({CREW:JSON.parse(/COLORS = (\[[^\]]*\])/.exec(s)[1].replace(/'/g,'\"')),INK:'#1f2a3a'}))" > "$R/colors.json"
"$B" -b --factory-startup --python-exit-code 1 --python render.py -- "$R/colors.json" "$R" "$@" > "$R/log.txt" 2>&1 || { tail -30 "$R/log.txt"; exit 1; }
grep -c SPRITE "$R/log.txt" | sed 's/$/ pictures rendered/'
PYTHONDONTWRITEBYTECODE=1 python3 sheet.py "$R" ../../home-run-crew/art
