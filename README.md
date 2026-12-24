# House Horde

A family crowd-shooter for the living room. Plain static files, no build step on the host.

- `index.html` is the whole game (built from `game-source.js` and `shell-source.html`; do not edit it by hand).
- `music.mp3` is the soundtrack; `boss3.mp3`, `boss2.mp3` and `boss.mp3` are the boss tracks for the Laundry Room, Kitchen and Toy Room (tags stripped). All must sit next to `index.html`. `fonts/baloo2.woff2` is the Baloo 2 font (Open Font License).
- `manifest.webmanifest`, `sw.js` and `icons/` make it installable and playable offline.
- What the games are for, how they should look and how they stay safe: `docs/PRODUCT.md`, `docs/DESIGN.md` and `docs/SECURITY.md`. `CLAUDE.md` points Claude to them. None of these four goes on the website.
- Add `#tv` to the address for the split-screen TV view.
- `stew.html` is Stew's Wide Load, Stew's own one-round style (spread/focus stream width, moving boss weak point), picked from Style in Settings. It saves only to `hh-stew` and does not change Advance, Runner or Clone.
- `start.html`, `controller.html` and `link.js` (phone as a controller) come from the TV app; the installed app opens on `start.html`, and `index.html?play` goes straight to the game.

- **Check everything with one command:** `node tools/check.mjs` runs every game's own tests, opens each one at TV, phone and tablet size, and holds it to the limits in `tools/targets.json`. Add `--changed`, `--quick` or the names of games to run less. How to use it, and what only a real TV or phone can show: `.claude/skills/verify/SKILL.md`.
- Colors: `node tools/colorblind.mjs` reads the player, gate, runner, piece and arrow colors out of every game and fails if two look alike to people with red, green or blue color blindness. Run it after changing any color. The nine player colors and the limits come from the party kit (`kit/README.md` in clunker-dash), so a player has the same color in every game; change them there first. Color is never the only clue: keep a pattern, shape, sign or word next to it, and don't reuse a color that means something else on the same screen.
- Checks: `node tools/horde/fuzz.js` (random input), `node tools/horde/camp.js` (people-like bots, for balance), `node tools/horde/shots.js` (a picture of every screen) and `node tools/horde/party.js` (real phone pages joined to the Cast TV page). They need Playwright.

All paths are relative, so the site works from any folder (for example a GitHub Pages project site).
New pages such as `clone.html`, a Cast receiver or a phone controller can be dropped in next to `index.html`;
the publish step adds them to the list of files saved for offline play.

## Offline play

- Every game plays with no internet once it has been opened online one time. Opening the Game Room (`games/`) saves every game it shows.
- `offline.js` is the service worker all games share. `tools/offline.mjs` runs when the site is published and writes each game's `sw.js` with the full list of its files, so no list is kept by hand. The `sw.js` files in the repo are placeholders that save nothing.
- A new game needs a `manifest.webmanifest`, and a line in its page that registers `sw.js` (as in `leap-street/index.html`).
- Don't load anything from another site. Fonts, libraries and sounds live in the repo.
- Test: `node tools/offline-test.mjs` builds the site, saves every game, stops the server and plays each one.
- Phones as controllers: on the website a phone and the TV find each other through a public relay, so that needs internet. The QR code works on any phone; the four digits need the phone on the same Wi-Fi as the TV. `node tools/pair-test.mjs` checks both in every game. The store apps (`play/`) use the home Wi-Fi only.

## Casting to any TV (Google Cast)

- `cast/index.html` is the Cast receiver (Cast console app `FB7299FC`, Custom Receiver, URL `https://technickal1.github.io/house-horde/cast/`). Keep this path: the console points at it.
- It plays `index.html` the way the TV app does (1280-wide page with `cast/tv.css` and `cast/tv.js`, copies of the TV app's), and seats phones with `cast/phones.js`, a JavaScript copy of the TV app's `Phones.java`. Keep the copies in step.
- `cast.js` (shared with Clunker Dash) has both sides: the receiver tells the phone that cast it how to reach the room, and `start.html`'s "Cast to a TV" button stores that like a saved TV and opens `controller.html`.
- Casting works from Chrome on Android or a computer. iPhones and iPads join with the code on the TV.
- The TV app's `site/start.html` must get the same Cast button, or `site.sh` will copy the old page back over it.

## Sprout Swap (sprout-swap/)

A family match-3 garden game that lives in its own folder and installs as its own app. It does not touch House Horde's files.

- `board.js` the rules (no drawing; tests and the balance bot use it too), `levels.js` the levels, `art.js` all the art (drawn in code), `game.js` the page, `index.html` styles and HUD.
- `index.html?tv` is the TV view (D-pad: arrows move, OK lifts a piece, an arrow swaps it, Back pauses). The TV app may also call `window.onRemoteKey(player, key, down)` and `window.ssBack()` (true if the game used the Back press; false on the map, so the app can close).
- Saves are under `ss-` keys for now; the prefix becomes the studio name later (one constant in `game.js`).
- Font: Lilita One (`sprout-swap/fonts/LILITA-OFL.txt`).
- Phones (the party kit, as in Clunker Dash): `start.html` (Play on this phone / Be a controller; joins a TV that's already playing), `controller.html` (the phone: room code or QR, Who's playing, a copy of its board to drag pieces on, the TV's map and cards to tap, buzzes), `link.js` (Clunker Dash's link with Sprout Swap's own room salt, so a code only reaches a Sprout Swap TV). Touch devices open on `start.html`; `index.html?play` plays on the device.
- With more than one player the group picks **Teamwork** (one shared board, two columns wider, a ring per person in their colour, pattern and face, moves +30% and pieces to collect +40% per extra player, a piece held on a phone is locked for others, swaps made while the board is busy wait their turn, a fun badge each at the end) or **Rivals** (a board each from the same start, the same moves, top score wins a crown). The map's 🤝/🏁 button switches. The remote (seat 0) and every phone are separate players. "Just phones" on the pick card takes the remote out, and so does not touching it for 25 seconds of a level; a press on a board brings it back.
- Messages: phone to TV `W a b` swap, `C i` / `C -1` finger down on a cell / lifted, `M a <action>` / `M lv <k>` / `M mode` / `M back` taps on the copy of the screen, `F i` / `N i what value` who you are, `K key 0|1`, `P t` ping. TV to phone: a JSON state (`v` = link version 1, `menu` or `board`), `B {c, m, s, g, st, n}` the board (two characters a cell) and HUD, `H kind` buzz (`swap bad made boom win lose`).
- Tests: `node tools/sprout-rules.mjs` (rules never break), `node tools/sprout-sim.mjs [runs] [level]` (bot win rates per level), `node tools/sprout-party.mjs` (a TV page and real phone pages on a pretend link: Teamwork, grab lock, badges, Rivals, leaving, full house; serve the repo on port 8765 first).

## Riff Pals (riff-pals/)

A call-and-response rhythm game in House Horde's paper style: a paper frog teacher plays a line of arrows (Left, Up, Right; each has its own colour, pattern and sound) on the beat, then you play it back in time. It lives in its own folder and installs as its own app. It does not touch House Horde's files.

- `chart.js` the rules (songs, lines, timing windows, scoring, freestyle, groove meter; no drawing, so tests use it too), `audio.js` all sound made with Web Audio (the band, the three shape sounds, clicks) plus song files and a tempo guess, `art.js` the paper art drawn in code, `game.js` the page, `index.html` styles and menus.
- Three play styles (title screen button, saved): **Falling** (default; shapes drop down three lanes onto a line, buttons under the lanes), **Sliding** (shapes slide along the top strip into a ring), **Copy me** (the teacher plays the line, then you copy it from memory). In Falling and Sliding a shape appears when the teacher plays it and reaches you one bar later (phones held upright look half a bar ahead in Sliding). Only the teacher is on screen for now.
- Timing runs on the audio clock. A press is placed on it from the event's timeStamp and moved back by the player's measured delay (the Timing screen: tap with 12 clicks). The picture uses the same delayed time.
- Songs: one made in code ("Pancake Jam") and three Pixabay tracks in `music/` (see `CREDITS.txt`), each with its BPM and the time of beat 1 in `SONGS` in `game.js`. Lines are generated from a seed, so a song is the same every time.
- Practice: lines loop to a click, the band, any song, or your own MP3 (the game guesses its tempo; nudge the tempo and beat 1, or tap the tempo). Turn the click on to check a song lines up.
- `index.html?tv` is the TV view: Left, Up (or OK) and Right play the three arrows, Back pauses; arrows and OK work the menus. The TV app may call `window.onRemoteKey(player, key, down)` and `window.rpBack()` (false on the title screen, so the app can close).
- Saves are under `rp-` keys for now. Not built yet: phones as controllers, Teamwork/Rivals, face-to-face mode (see the plan).
- Tests: `node tools/riff-rules.mjs` (rules), `node tools/riff-smoke.mjs` (a bot plays on time in a browser: 3 stars, a song file, pause, practice, the Timing screen; serve the repo on port 8765 first). `node tools/riff-icons.mjs` draws the icons. `node tools/riff-artifact.mjs > riff.html` builds a single-file copy.

## Leap Street (leap-street/)

A one-button endless hopping game in a blocky 3D style that lives in its own folder and installs as its own app. It does not touch House Horde's files.

- `game.js` is the whole game (Three.js r160 module, `three.module.min.js`, MIT, see `three-LICENSE.txt`); `index.html` has the styles and HUD.
- Controls: tap hops forward; swipe left or right to sidestep and down to hop back. Keys: Up/Space/Enter, Left, Right, Down (also WASD and gamepads). `index.html?tv` shows remote hints. The TV app may call `window.onRemoteKey(player, key, down)` with Arrow* / Enter names and `window.lsBack()` (always false, so the app can close).
- Lanes are grass, roads, rivers with logs and rails with a flashing signal before each train. Standing still too long ends the run.
- Each object is one merged vertex-coloured mesh. Quality "hi" adds real shadows (1024 map) and up to 1.6 million pixels; if a device runs under 48 fps after a few seconds of play it drops to "lo" (no shadows, 1x pixels) and remembers it (`ls-quality`). `#hi` or `#lo` forces one.
- Sounds: `sfx/` holds trimmed recordings (train, whistle, three horns, road hum loop); see `CREDITS.txt`.
- `#bot` plays by itself and `#fps` shows fps, draw time and draw calls (also in `window.__stats`), for testing.
- The best score is saved under `ls-best`; the save prefix is `SAVE` in `game.js`.

## Fence Hoppers (fence-hoppers/)

A three-lane backyard runner in 3D for one to six players: run a yard, dodge, slide and grab bottle caps, then time your hop over the fence. It lives in its own folder and installs as its own app. It does not touch House Horde's files.

- `run.js` the rules (no drawing; tests and the balance bot use it too), `art.js` every model, built in code, `audio.js` all the sound (the tune is ours, made in code), `game.js` the page, `index.html` styles and menus, `three.module.min.js` Three.js r160 (MIT).
- The hop: press up about 0.3 s before the fence (the striped mat, or when the closing ring fits). Perfect hops fly high, speed you up, push the mower back and earn a star. Each player's usual lateness (TV and phone delay) is learned and allowed for, up to 0.12 s. The lane you hop from picks the next yard; ×2 yards pay double.
- Three stars turn the next fence gold: hop it (all together in a team) for the Big Hop over two whole yards.
- In a team, a runner who crashes rides on a teammate's back until the next fence and can lean left or right to grab caps. Rivals plays the same run for points.
- `index.html?tv` is the TV view (arrows, OK hops, Back pauses). The TV app may call `window.onRemoteKey(player, key, down)` and `window.fhBack()` (false on the title screen, so the app can close).
- Phones: `start.html` (play here or be a controller), `controller.html` (swipe pad, runner picker, a copy of the menus), `link.js` (the party kit's link with this game's own room salt). Messages are listed above `phoneLink` in `game.js`. The remote (seat 0) and every phone each have a runner of their own; the player number the TV app sends is not a seat. A remote nobody uses steps out after 10 seconds of a run with phones, or from the title's Remote row, and its next arrow press brings it back. On one keyboard, W on the title screen adds a second player (WASD); each gamepad adds a player too.
- Saves are under `fh-` keys. TVs start in "lo" quality (no real shadows); other devices start in "hi" and drop to "lo" under 47 fps. `#hi` or `#lo` forces one, `#fps` shows stats, `#bot` plays by itself.
- Tests: `node tools/fence-sim.mjs [runs]` (bot runs for balance, no browser), `node tools/fence-party.mjs` (a TV page with real phone pages on a pretend link; serve the repo on port 8765 first). `node tools/fence-icons.mjs` draws the icons.

## Crosswalk Crew (crosswalk-crew/)

A family co-op game in a blocky 3D town, with two ways to play.

**One button** (`rules.js`): one player is the crossing guard and needs only one button. Each street takes two presses: the first raises the stop sign and the cars stop, the second walks the guard forward, and then up to six hoppers cross and pick up lost things.

**Teamwork** (`team.js`, built on the same rules): there is no guard, and everybody hops. A flat stop sign lies on the curb on both sides of each road. While somebody stands on one, the cars of that road wait and the others can cross and fetch. Nobody can leave the curb unless somebody else is on a sign, so whoever stopped the cars is brought over by a friend on the far side. The goal is shared: all the lost things (one more than there were players at the start, 3 to 6 a street) and everyone across. Wider streets have a safe island in the middle and a pair of signs for each half.

It lives in its own folder and installs as its own app. It does not touch House Horde's files. It has a card in the Game Room and is not in the store apps yet.

- **Keep the one-button game simple.** One street with cars at a time, three lost things on it, and one line of words on the screen that says what to do now. No clock, score, lives, levels or side characters: an earlier version had them and there was too much going on.
- `rules.js` and `team.js` the rules (no drawing; tests and the helper bots use them too), `art.js` puts every model together, `models.js` the cars, shops and street furniture packed by `tools/crosswalk-models.py` from KayKit's City Builder Bits (CC0), `audio.js` all the sound, `game.js` the page, `index.html` styles, `three.module.min.js` Three.js r160 (MIT).
- **One button is enough for everything** but Teamwork play, menus included. Space, Enter, OK, a mouse click or a pad button is the guard's press in play and takes the lit choice in a menu; the light moves on by itself. Nothing needs a hold, a double press or a quick press. A second press within the "Ignore repeat presses" time is dropped, a second press while cars are still stopping counts once they have, and a press just after the menu light moves on counts for the choice before. A press with nothing to do still gets a small nod of the sign and a soft note. No press for 45 seconds pauses, which is how a one-button player reaches the pause menu; after two rounds its light settles on Keep going. On a touch screen any tap is the button and a swipe hops.
- Hoppers can't step out until the guard has, so the team can't cross without the guard. No car ever touches anyone, and nothing can be lost. While someone is playing a hopper, the helpers leave the lost things to them. A hopper who is still not over after a minute is walked across.
- Teamwork: arrows, a swipe or a phone hop; OK, Space, a click, a tap or a pad button hops forward. A helper holds a sign for people, or fetches while a person holds it. A player who rests 12 seconds is walked along, a road where nothing gets done for 30 seconds opens by itself, and 75 seconds with nobody there pauses. Only the current street's signs are drawn, so there is never a sign that does nothing.
- **No flashing.** Nothing blinks, pulses, shakes or flashes; restarts fade; the view glides. Keep traffic paint close to the road in brightness. `tools/crosswalk-flash.mjs` checks this. Never call the game medically safe.
- **Colour-blind safe.** Hoppers use the first six party kit player colours plus a shape and a hat each. The guard, the cars and the lost things use none of them, so a match never suggests a link that isn't there. `tools/colorblind.mjs` checks the colours.
- Players: arrows (or the remote's arrows), WASD, IJKL, pads and phones each get a hopper of their own; helpers fill in up to two. A hopper left alone is walked across.
- Phones: `controller.html` (hopper, or the guard with one screen-wide button; in Teamwork every phone is a hopper, and the guard gets the job back afterwards). A hopper picks one of six looks while a menu is up, never one that is taken. `link.js` is the party kit's link with this game's own room salt. Messages are listed above `LINK_V` in `game.js`.
- `index.html?tv` is the TV view. The TV app may call `window.onRemoteKey(player, key, down)` and `window.ccBack()` (false on the title screen, so the app can close). `#hi` or `#lo` forces a quality, `#fps` shows stats, `#bot` plays by itself (`#bot,team` in Teamwork). Saves are under `cc-` keys.
- Tests: `node tools/crosswalk-sim.mjs [runs]` (the one-button rules, no browser), `node tools/crosswalk-team-sim.mjs [runs]` (Teamwork, with keen, idle, wandering and stubborn players); and with the repo served on port 8765, `node tools/crosswalk-party.mjs` (one button through every screen, nine screen sizes, phones on a pretend link) and `node tools/crosswalk-flash.mjs`. `node tools/crosswalk-icons.mjs` draws the icons.

## Skewer Crew (skewer-crew/)

A calm teamwork game about one night at a night market food stall: chop, grill, sauce and serve skewers. You run one station, bots run the others, and you can hop to another one at any time. Nothing burns, nobody leaves and nothing counts down (the moon shows the time). It lives in its own folder. One screen for now: no phones, no TV view, no service worker.

- `rules.js` the night as one plain JSON object, moved on by `tick(night, seconds)` and small actions, with every number in `TUNE` (no drawing, so the tests use it too), `art.js` puts the sprites on the page and holds the colors, `art/` the packed sprites, `game.js` the page, `index.html` styles.
- Calm on purpose: each thing is on the screen once, and what your station has no use for steps back. The paper slip on top of the panel says the one thing to do. Orders stand in bubbles over the customers, with the sauces pale while you chop or grill; at Serve the bubbles go and the plates show the orders, and you hand a plate to the customer in the stall above. The counter only shows what each station is working on; what waits is counted in sticks on the station buttons. The first third of the night has small orders and one customer at a time (`calmPart` in `TUNE`). The smoke test counts the pictures on a phone and fails when there are too many.
- A station somebody plays gets a quiet helper robot when its work piles up, so a small or resting player never makes the night go worse than the bots would. It steps back as soon as you act. While you have nothing to do, the bots work a bit faster so the next job comes soon.
- Every food has its own outline and every sauce its own mark (honey drips, chilli zigzags, square salt grains). Ticket numbers are always white on a dark notched stub, waiting work is little sticks, and blue with stripes always means you: your station with the word YOU, the pot in your hand, the skewer or plate you hold. A white ring marks what to touch next.
- `#fast` plays a 40-second night, `#bots` lets the bots play alone. Keys: 1 to 4 pick a station, Q W E R and Space play it, M sound, Esc how to play. Saves are under `sc-` keys.
- Tests: `node tools/skewer-sim.mjs [nights] [fast]` (tips, stars and waiting time for bots and five kinds of player; fails when the balance is off), and with the repo served on port 8765, `node tools/skewer-smoke.mjs` (mouse and touch play at every station, five screen sizes, no emoji or drawn SVG pictures, no words under 16 px on a phone or 24 px on a big screen, helper, keys, saves; add `nights` for a full night at each station). `node tools/skewer-icons.mjs` draws the icons. `node tools/skewer-artifact.mjs /tmp/skewer.html` builds a single-file copy.
- Pictures: every one is a sprite rendered from a 3D model that Python builds in Blender; the game itself draws nothing in 3D. `tools/skewer-art/build.sh` remakes them all (about 5 minutes; needs `tools/3d/setup.sh` and Python with Pillow and NumPy) and writes `skewer-crew/art/` plus a contact sheet at `/tmp/skewer-renders/sheet.png`. `build.sh corn 'bear-*'` renders only those names again. `list.py` is the list of sprites (size, framing, outline), `kit.py` the one camera, light and set of shapes, `food.py`, `things.py`, `folk.py` and `scene.py` the models. Food and sauce colors are written once, in `art.js`; the build reads them there and writes down how they came out, and `node tools/colorblind.mjs` checks both.
- Add a customer: add its three colors to `FOLK` and its ears (and hat) to `EARS` in `tools/skewer-art/folk.py`, run `build.sh`, then add its name to `FOLK` in `skewer-crew/art.js`. The faces, wave and shrug come by themselves.
- Add a food: give it a color in `FOOD_COLORS` (`skewer-crew/art.js`) and an inside color in `INSIDE`, a `piece`, a `whole` and a `raw` shape in `tools/skewer-art/food.py`, add its name to `FOODS` in `list.py`, run `build.sh`, then add it to `FOODS` in `rules.js`. Give it an outline of its own, run the color check, and run the balance test. The chop station has room and keys for three foods, so a fourth needs a fourth button there.

## Fire Truck Crew (fire-truck-crew/)

A family team game in a small 3D town, with two versions picked on the title: **Teamwork** and **One button**. It lives in its own folder and installs as its own app. It has a card in the Game Room and is in the Game Room TV app (`play/README.md`). Nobody can lose, and there is no clock or score.

- **Teamwork** (`team.js`): everybody has a firefighter with a hose. Walk to a house and hold for water. A fire needs as many hoses at once as it has drops drawn on it: small fires one, big ones two, the last fire of street 5 three. The truck is one more hose that drives itself to where it is missed, and one press is one spray, so the one-button player has a full part. Five streets of about a minute; the number of fires follows the number of people. A helper on foot comes when nobody on foot is playing, or when a big fire has waited 15 seconds for its other hose. Every street cleared is one crew star, kept under `ft-stars`.
- **One button** (`game.js`): one player drives, one aims, and one runs the water with a single button. Three streets. One press moves the truck one house, the hose one floor, or gives one three second spray that stops by itself. The truck and the hose move with the water on, so a quick crew puts out two fires with one spray. Helpers do any job nobody holds, and step in when a job waits 15 seconds; they move only with the water off.
- **One button is enough for everything, in both versions.** Space, Enter, OK or a tap is the water, and takes the lit choice in a menu; the title's light moves on by itself. Nothing on that button needs a hold, a double press or a quick press. A second press within a second is dropped. An early press waits for the truck. In One button nothing sprays without a press, except for a crew of phones where nobody took the one big button. A missed spray must not reset the helpers' waits, or steady pressing freezes the game. `rules` in `tools/fire-party.mjs` holds these promises.
- **No flashing.** Nothing blinks, pulses or shakes. The truck's speed and the contrast of its panels and wheels are low on purpose. `tools/fire-flash.mjs` checks this, with one player and with seven. Never call the game medically safe.
- Files: `game.js` the One button rules, menus, sound, page and phones; `team.js` the Teamwork rules, with no drawing; `world.js` everything drawn in 3D; `people.js` the party kit's nine player colors, each with a pattern; `models.js` the shapes and `art/` their textures, both made by `tools/fire-art/build.sh` (don't edit by hand); `shapes.js` reads the shapes; `three.module.min.js` Three.js r160 (MIT). At most about 40 draw calls with seven players. The page starts drawing when its first textures are in, and loads the other streets' after that.
- Art: our own Blender models. `tools/fire-art/build.sh` (about 15 minutes; `SAMPLES=6` for a quick rough look) makes the shapes (`models.py`, from the parts and surfaces in `kit.py`), bakes light and shadow into textures (`bake.py`) and writes the game's files (`pack.py`). The street and the truck are baked in full, for the angle the game looks from, and faces nobody can see are left out: a TV then only copies pixels, with no live light or shadow. People, wheels and hoses turn, so they get soft light only and `world.js` adds a sun that matches. Player, wall and grass colors are filled in by the game, so one set of textures serves every street of the same height. `blender -b --python tools/fire-art/look.py -- out.png street|truck|people` shows the models without the game.
- Phones: `controller.html`, `link.js` (the party kit's link with this game's own room salt). Pick a color and, if you like, a name; both are remembered on the phone and nobody shares a color. Then "Firefighter" or "One big button" (one phone at a time, never buzzes). Firefighters walk and spray in Teamwork; in One button one phone gets Drive and Hose, two get one each and can swap. A phone that drops out keeps its firefighter for 10 seconds. Messages are listed above `LINK_V` in `game.js`; after changing them, update `tools/phone-states.json`.
- Keys: arrows or A and D walk or drive, W or Up is a firefighter's water in Teamwork (hold it), Space and Enter are always the one button. `index.html?tv` is the TV view: name tags instead of touch buttons, no shine on people, and one pixel drawn for each on the page. The TV app may call `window.onRemoteKey(player, key, down)` (send key up too: in Teamwork the arrows walk, and OK is then that firefighter's water while held; before any arrow OK is the truck) and `window.ftBack()` (false on the title screen, so the app can close). `#fps` shows the frame rate.
- `node tools/fire-artifact.mjs out.html` packs the one-page version for Claude (one device, no phones), so there is only one source.
- Tests: `node tools/fire-sim.mjs` (bots play Teamwork at every crew size, and it fails if somebody waits too long). With the repo served on port 8765: `node tools/fire-party.mjs [part ...]` (one-button bots, the promises, nine screen sizes, phones on a pretend link, the packed page) and `node tools/fire-flash.mjs`. `node tools/fire-icons.mjs` draws the icons.

## Home Run Crew (home-run-crew/)

Family baseball in a backyard ballpark, with two games on the title. It lives in its own folder and installs as its own app.

- **Teamwork**: three innings. Everyone bats once an inning while the others run the bases, then a machine lobs balls out and everyone catches. A run home or a catch is one point for the whole crew. The team best is kept for each crew size. There is no Rivals game.
- **One Button**: player 1 (Blue) swings with one press when the ball fills the ring; the others run, one tap a base. 12 balls. Calm turns every press into a hit; Real can miss, has a goal, and sends a runner caught between bases back one.
- In both, nobody is ever out, and the dog bringing the ball home is the only clock. When nobody can make another base the dog hurries. Every third ball hit while it fills the ring is a home run, and everybody jogs home by themselves.
- **One button is enough for everything, in Teamwork too.** Space, Enter, OK or a tap swings, runs, and in the field runs to the nearest ball nobody has called. In a menu it takes the lit choice; the light moves on by itself. Nothing needs a hold, a double press or a quick press; a second press within 0.6 seconds is dropped. Steering in the field (arrows, WASD for player 2, a drag, a phone) is extra.
- Two to six play. Helpers fill the crew up to four, take over from anybody who is quiet for two plays, and give the seat back at the next press. In the field they leave a ball for each person. A game nobody touches pauses.
- `rules.js` all rules and numbers (`Game` is One Button, `Team` adds Teamwork; no page needed), `game.js` page, input, phones and drawing, `audio.js` sounds made in code (all swell in), `art/` the pictures.
- Pictures are rendered in Blender from our own models: `tools/homerun-art/build.sh` remakes them (about 5 minutes; same needs as Skewer Crew's) and reads the player colors from `rules.js`. It also writes where each field picture was seen from, so the page can place everybody on it. The page draws sprites on one canvas over a still picture.
- **No flashing.** Nothing blinks, pulses or shakes, and runners leave one after the other so a bunched-up crew doesn't flicker past. `tools/homerun-flash.mjs` checks patches the size of a player. Never call the game medically safe.
- Phones: `controller.html` (pick one of the six, then one big button; in the field a drag steers), `link.js` (the party kit's link with this game's own room salt). The One Button batter's phone keeps one button on every screen, menus included, and never buzzes. Messages are listed above `LINK_V` in `game.js`.
- `index.html?tv` is the TV view. The TV app may call `window.onRemoteKey(player, key, down)` and `window.hrBack()` (false on the title screen, so the app can close). `#fps` shows the frame rate. Saves are under `hr-`.
- `node tools/homerun-artifact.mjs out.html` packs the one-page version for Claude (one device, no phones).
- Tests: `node tools/homerun-sim.mjs` (whole games without a page; fails when the balance is off), and with the repo served on port 8765, `node tools/homerun-party.mjs [part ...]` (one-button bots, the rules above, ten screen sizes, phones on a pretend link, the packed page), `node tools/homerun-flash.mjs` and `node tools/pair-test.mjs home-run-crew` and `node tools/phone-text-test.mjs home-run-crew`. `node tools/homerun-icons.mjs` draws the icons.

## The Henry Story (games/)

The title screen (named The Henry Story; the home page technickal1.github.io forwards here) that lists every family game: `https://technickal1.github.io/house-horde/games/`. One page, no build step. The Game Room TV app (`play/README.md`) is this page with the games packed in; it picks up a new card only with its next install.

- Each card links to a game's own front door (`../start.html`, `../sprout-swap/`, `../leap-street/`, `../riff-pals/`, `../fence-hoppers/`, `../home-run-crew/`). Clunker Dash lives in its own repo on the same site, so its card links to `../../clunker-dash/` and its icon is a copy in `games/icons/`. Add a card in `games/index.html` when a new game folder lands, and remake `games/icons/` (a 2×2 of the game icons) if you like.
- Remote and keyboard: arrows move to the nearest card, OK/Enter plays it. The last game played (`gr-last`) starts picked. Touch screens just tap.
- App naming: new games' TV app ids use the `thehenrystory` name (for example `app.thehenrystory.riffpals`). Installed TV apps (`app.househorde.tv`, `app.sproutswap.tv`, `app.leapstreet.tv`) keep their ids, because a new id means empty saves.
- Fits any screen with no scrolling (the same `--u` shrink loop as `start.html`); five across on wide screens and three across on tall ones (an eleventh card needs new rules); blurbs hide on small phones.
