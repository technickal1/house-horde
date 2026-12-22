#!/usr/bin/env bash
# Gets Blender (about 400 MB, checked against its published checksum) and the small Node helpers. Nothing to install for Blockbench: it runs as a web page.
set -e
V=5.2.6; HOME3D=${BLENDER_DIR:-$HOME/tools/blender}; BASE=https://download.blender.org/release/Blender${V%.*}
if [ ! -x "$HOME3D/blender" ]; then
  T=$(mktemp -d); curl -sSf -o "$T/blender-$V-linux-x64.tar.xz" "$BASE/blender-$V-linux-x64.tar.xz"
  (cd "$T" && curl -sSf "$BASE/blender-$V.sha256" | grep linux-x64.tar.xz | sha256sum -c -)
  mkdir -p "$HOME3D"; tar xJf "$T/blender-$V-linux-x64.tar.xz" -C "$HOME3D" --strip-components=1; rm -r "$T"
fi
"$HOME3D/blender" -b --version | head -1
cd "$(dirname "$0")" && npm install --no-audit --no-fund
