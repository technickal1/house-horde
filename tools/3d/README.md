# 3D models from Blender and Blockbench

Scripts that build a game character in Blender and in Blockbench from one shared list of bones, colours and moves. The Fence Hoppers team is made here: blocks from Blockbench with a small corner radius from Blender.

## The Fence Hoppers team

- `team.js` holds one design per runner: colours, a 14 x 12 pixel face, head, tail and feet. Everybody shares the body, cape, bones and moves.
- `build-team.sh [names]` (about 25 seconds for all) builds them and writes `fence-hoppers/models/`: one `.glb` per runner (1,500 to 2,600 triangles, two draw calls) and `moves.glb`, the nine moves they share. The Blockbench projects land in `team/`, ready to open and edit by hand.
- `pack-team.mjs` splits the moves off. The game matches bones by name, so every runner needs the same bone names.
- To add a runner: add it to `team.js` and to `RUNNERS` in `fence-hoppers/art.js` (the file is named after the runner), give it a line in `BLOCK_CROWN` for hats.

## Leap Street

- `street.js` holds every model as a short list of blocks. `build-street.sh` (about 25 seconds) makes them in Blockbench, rounds the big blocks a little in Blender and writes `leap-street/models.js`; `leap-street/shapes.js` reads it. The Blockbench projects land in `street/`.
- `CORNERS='.03 one' ./build-street.sh` rounds every block more; `CORNERS='.0001 one big=9'` keeps them all sharp.
- `build-street-blender.py` makes the same models the Blender way, with real curves. It was built for a comparison and no game uses it yet.
- The `calm` ones are for the one-button mode: plain sides, so nothing flickers. After changing them run `tools/calm/check.cjs` (flashing) and `tools/calm/play.cjs` (one slow button).

## Fire Truck Crew

- `fire.js` holds the truck, firefighters, neighbors, house pieces and street props in the same form as `street.js`, and `build-fire.sh` (about a minute) writes `fire-truck-crew/models.js`. It runs `build-street.sh` with `SET=fire`. The Blockbench projects land in `fire/`.

## Biscuit in both tools

The first comparison, kept as a worked example.

- `setup.sh` gets Blender 5.2 LTS and the Node helpers. Blockbench needs no install: the script opens web.blockbench.net in headless Chromium (Playwright).
- `build.sh` builds both and writes `biscuit/`: `biscuit-blender.glb` (1,984 triangles, for phones and tablets), `biscuit-blender-light.glb` (895, for the TV), `biscuit-blockbench.glb` (506), and the files to open by hand, `biscuit.blend`, `biscuit-light.blend` and `biscuit.bbmodel`.
- `make-spec.js` the shared design: bones, palette, and nine clips (idle, run, jump, slide, stumble, hop, fly, ride, cheer). Y up, facing +Z, metres, about 1.45 tall with ears.
- `build-blender.py` the Blender model. Shading is baked into vertex colours, so there are no textures. One script makes both versions: `D(full, light)` picks the value, so bones, clips and materials always match and a game can swap one file for the other.
- `blockbench-page.js` the shared body for the Blockbench models, run inside the app by `build-blockbench.mjs`. Colours are a small pixel texture.
- `round-blocks.py` takes any `.glb` that `build-blockbench.mjs` made and rounds every cube in Blender, keeping its paint, bones and clips (`biscuit-rounded.glb`, the same small corner radius everywhere, 1,914 triangles; `biscuit-soft.glb`, big toy-like curves, 2,746). So a runner can be changed by hand in Blockbench and rounded again with one command.
- `tidy-glb.mjs` makes either export game-ready: named materials (`body`, and `team` for the player's colour), one draw call each, fewer keys.
- `glb-to-tris.mjs` turns a still `.glb` into flat-coloured triangles, for renderers that don't load glTF (Clunker Dash).

Things that cost time: Blockbench turns the root group into the skinned mesh, so never animate the root (hang everything off a still `rig` group). It names textures but not materials. Blender must key every bone in every clip, or poses leak between clips.

Biscuit is our own design. Outside art must be CC0 and credited in the game that uses it.
