#!/usr/bin/env bash
# Builds the family's Game Room app and puts it on the TV without opening it. Saves stay.
#   play/gameroom.sh [--clunker ../clunker-dash-tv] [--build]      --build: only build, don't install
# Needs what play/README.md lists. To install, connect adb to the TV and name it in ANDROID_SERIAL, so nothing else gets the app.
# Always run it on the same computer: Android takes an update only when it is signed with the same key.
set -euo pipefail
cd "$(dirname "$0")"
clunker=() install=1
while [ $# -gt 0 ]; do case "$1" in
  --clunker) clunker=(--clunker "$(cd "$2" && pwd)"); shift 2 ;;
  --build) install=; shift ;;
  *) echo "Unknown: $1" >&2; exit 1 ;;
esac; done
if [ -n "$install" ]; then : "${ANDROID_SERIAL:?Set it to the TV, as adb devices shows it}"; fi
node sync.mjs gameroom "${clunker[@]}"
THS_VERSION_CODE=$(($(git log -1 --format=%ct) / 60)) THS_VERSION_NAME=$(git log -1 --format=%cd-%h --date=format:%Y.%m.%d) android/gradlew -p android -q assembleGameroomDebug
apk=android/app/build/outputs/apk/gameroom/debug/app-gameroom-debug.apk
ls -l "$apk"
if [ -n "$install" ]; then adb -s "$ANDROID_SERIAL" install -r "$apk"; fi
