# 3D models from Blender and Blockbench

Scripts that build a game character in Blender and in Blockbench from one shared list of bones, colours and moves. Biscuit the Hare (Fence Hoppers) is the worked example. Not part of any game: copy the finished `.glb` into the game that uses it.

- `setup.sh` gets Blender 5.2 LTS and the Node helpers. Blockbench needs no install: the script opens web.blockbench.net in headless Chromium (Playwright).
- `build.sh` builds both and writes `biscuit/`: `biscuit-blender.glb` (1,984 triangles, for phones and tablets), `biscuit-blender-light.glb` (895, for the TV), `biscuit-blockbench.glb` (506), and the files to open by hand, `biscuit.blend`, `biscuit-light.blend` and `biscuit.bbmodel`.
- `make-spec.js` the shared design: bones, palette, and nine clips (idle, run, jump, slide, stumble, hop, fly, ride, cheer). Y up, facing +Z, metres, about 1.45 tall with ears.
- `build-blender.py` the Blender model. Shading is baked into vertex colours, so there are no textures. One script makes both versions: `D(full, light)` picks the value, so bones, clips and materials always match and a game can swap one file for the other.
- `blockbench-page.js` the Blockbench model, run inside the app by `build-blockbench.mjs`. Colours are a small pixel texture.
- `round-blocks.py` takes any `.glb` that `build-blockbench.mjs` made and rounds every cube in Blender, keeping its paint, bones and clips (`biscuit-rounded.glb`, the same small corner radius everywhere, 1,914 triangles; `biscuit-soft.glb`, big toy-like curves, 2,746). So a runner can be changed by hand in Blockbench and rounded again with one command.
- `tidy-glb.mjs` makes either export game-ready: named materials (`body`, and `team` for the player's colour), one draw call each, fewer keys.
- `glb-to-tris.mjs` turns a still `.glb` into flat-coloured triangles, for renderers that don't load glTF (Clunker Dash).

Things that cost time: Blockbench turns the root group into the skinned mesh, so never animate the root (hang everything off a still `rig` group). It names textures but not materials. Blender must key every bone in every clip, or poses leak between clips.

Biscuit is our own design. Outside art must be CC0 and credited in the game that uses it.
