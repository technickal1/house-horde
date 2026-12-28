#!/usr/bin/env bash
# Rebuilds home-run-crew/models.js, every 3D model of the game, from models.py (about a minute).
# Needs Blender and meshoptimizer (tools/3d/setup.sh gets both). No outside models are used. The player colors and the bases are read from rules.js.
set -e
cd "$(dirname "$0")"; B=${BLENDER_DIR:-$HOME/tools/blender}/blender; T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
node -e "const R=require('../../home-run-crew/rules.js');console.log(JSON.stringify({CREW:R.COLORS,INK:'#1f2a3a'}))" > "$T/colors.json"
export BASES=$(node -p "JSON.stringify(require('../../home-run-crew/rules.js').BASES)")
"$B" -b --factory-startup --python-exit-code 1 --python models.py -- "$T/colors.json" ../../home-run-crew/models.js > "$T/log.txt" 2>&1 || { tail -30 "$T/log.txt"; exit 1; }
grep -E '^(MODEL|SIZE)' "$T/log.txt"
node lite.mjs ../../home-run-crew/models.js
