# Design principles

Rules for anything a player sees, hears or presses. What the games are for is in [PRODUCT.md](PRODUCT.md). Game-by-game detail is in the [README](../README.md).

## On every screen

1. **Read it from the couch.** TV text is as big as on a Nintendo Switch game. Skewer Crew's test holds the floor at 24 px on a 1080p screen and 16 px on a phone.
2. **Stay inside the edges.** Keep words and buttons 5% in from each side on a TV, because some TVs cut the edges off.
3. **Everything fits, nothing scrolls.** Each screen fits its device, from a small phone to a TV. Size pages with `height:100%` and `svh`, not `dvh`: inside an installed app a phone can report `dvh` taller than the screen, which cuts off the bottom button.
4. **Say it once, in few words.** Each piece of information is on the screen once. Use short words, icons and badges in small groups. The calm games have one line that says what to do now.
5. **No interruptions.** A restart or a menu shouldn't jump or flash. An update waits until the round is over.

## Color

About 1 in 12 boys can't tell red from green the way others do, so color-blind safe colors are standard in every game.

- **Never color alone.** A shape, pattern, sign, picture or word says the same thing. The screen must still work in gray.
- **No false links.** Two things share a color only if they belong together. Yellow dots to count must not sit beside a yellow answer.
- **A player is the same color in every game.** The nine colors, their order and the limits are in the party kit (`kit/README.md` in the clunker-dash-tv repo). Change them there first, then here.
- **Check it.** Run `node tools/colorblind.mjs` after any color change, and add new games to it.

## Motion and sound

- Crosswalk Crew, Fire Truck Crew, Home Run Crew and Leap Street's one-button mode have **no flashing**: nothing blinks, pulses or shakes, and the view glides or fades. Run `tools/crosswalk-flash.mjs`, `tools/fire-flash.mjs`, `tools/homerun-flash.mjs` or `tools/calm/check.cjs` after a change there. Home Run Crew's Teamwork game moves more, so its check allows 3 light-dark swings a second in one patch, where the one-button games allow 2.
- Phones buzz for what happens to that player. The one-button phone in Fire Truck Crew and the batter's phone in Home Run Crew's One Button game never buzz.
- On the TV, open the sound with `new AudioContext({ latencyHint: 'playback' })` (the word, not a number). Asked the usual way it dropped 5 to 6% of the sound on the family's TV (measured Dec 24, 2026). It plays about a quarter second later, so phones and tablets keep the quick way. Riff Pals does it on the TV too: measured Dec 26, 2026, the quick way reported a delay of 0.33 to 0.37 seconds there, and the steady one 0.38 with nothing dropped. The first sound also sets the size for every game opened after it, so one game asking the quick way spoils the rest. Game Room does this for every game in it; a game with its own TV app does it itself. `quicksound` in the address turns it off, to compare. Sound that late can't answer a press, so in Riff Pals the player's notes are put on the beat ahead of time there and go quiet after a miss (Dec 28, 2026; not yet judged by ear on the TV).
- Skewer Crew has recorded sound effects and one calm music track (Dec 24, 2026). Keep them soft: burnt food is a quiet puff, "not yet" a gentle double knock. The music sits well under the effects, halves on the result card and waits while the game is paused. One button silences all of it.
- Boss music, once started, plays until the level ends.

## Controls

- **Remote:** arrows move, OK picks, Back pauses. In House Horde, Up opens the menu (held, with two or more players). Every TV screen works with the remote alone.
- **Phone:** it always matches the TV, with the same screen, hints and choices to tap.
- **Touch:** big targets, no hover, no page scrolling.
- **One button:** the light in a menu moves by itself and a press takes the lit choice. An extra press right after the first is dropped.
- Keep the hooks the TV apps call: `window.onRemoteKey(player, key, down)`, each game's Back function and `?tv`. Change the game and its controller together.

## Art

- Each game has a look of its own. Don't restyle one game to match another.
- Don't use emoji or pictures drawn in code as art in a new game. Build models in Blender or Blockbench (`tools/3d/`, `tools/skewer-art/`), or use CC0 packs. Models and packs are CC0 or our own; music and sounds are credited with their license.
- The blocky games use slightly rounded corners, one small radius on every block of a set.
- Fire Truck Crew is no longer blocky (Dec 24, 2026): it aims for the look of a polished Unity game. Round toy shapes, real surfaces (siding, brick, shingles, leaves), and soft light and shadow baked in Blender, so it stays cheap on a TV. Keep every model in one set of light: `tools/fire-art/`.

### House Horde's paper look

Used by its menus, phone pages and controller, and by the title screen in `games/`.

- Flat fills on paper `#fff4e0`, with ink `#1b1230` for words. No blur, glass, glow or gradients.
- Cards have an ink outline and a hard shadow straight down. A button's edge and shadow are a darker shade of its own color, and a press sinks it.
- Red `#ff5a5f` is go, with ink words on it. Purple `#c9b8ff` is a choice. Yellow `#ffc83d` is what's selected, which is also lifted.
- Grandstander for words, Fredoka for numbers.

## Cheap to draw

The Chromecast is short on processor time, so smooth play is a design limit.

- Draw things once and reuse them: baked sprites, one atlas, cached backgrounds, shared or merged models.
- Keep draw calls few, and shadows and see-through layers fewer. Fall back to a lighter look on a slow device.
- Look at `#fps` or `#bench` on the real device before calling something faster.

## Not decided yet

- Whether "no flashing" becomes the rule for every game. The other games have not been checked for it.
- Whether the older games that use emoji or code-drawn art get redone, or stay as they are.
- One style for phone controllers. The party kit asks for soft raised buttons, and House Horde's paper look is flat.
- Whether 24 px on a TV and 16 px on a phone is the floor for every game.
