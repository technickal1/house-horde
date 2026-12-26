---
name: verify
description: Check the games end to end after changing any of them, or anything they share. Use before opening or merging a pull request that touches a game, a phone page, offline play, colors or the store apps.
---

# Verify the games

A merge to `main` publishes the website, and no test runs on a pull request here. This check is the one that counts.

## 1. Run it

```
git fetch origin main
node tools/check.mjs --changed
```

| Command | Use it for | Time |
| --- | --- | --- |
| `node tools/check.mjs --changed` | Before a pull request: only the games that differ from `main` | 5 to 10 minutes |
| `node tools/check.mjs fence-hoppers` | One game while you work on it (name as many as you like) | 5 to 6 minutes |
| `node tools/check.mjs --quick` | Rules, colors, sizes and screens, with no playing through. Add game names to make it shorter | about 3 minutes |
| `node tools/check.mjs` | Every game, after a change to something they share | about 10 minutes |

Run the long ones in the background. The tests need port 8765, so stop your own server there first. The store app test needs the `clunker-dash-tv` repo next to this one, on its latest `main` (an old copy fails with "expected 1 of ... found 0"); without it that test is listed as SKIPPED.

## 2. Look at the pictures

Open the `.png` files for your game in `/tmp/check`: TV, phone, phone sideways and tablet, when it opens and while playing. A test can't see that a screen is ugly, crowded or confusing, and words painted inside a canvas are not measured. Read [docs/DESIGN.md](../../../docs/DESIGN.md) if you changed what a player sees.

## 3. Play the thing you changed

The tests cover what was there before. Drive your own change in the browser as a player would, with the remote's keys and with touch. If it's a new rule or a fixed bug, add it to that game's own test in `tools/`.

## 4. Read the result

- **FAIL**: fix it, then run that game again. The full output is in the file named under it.
- **2nd try**: it failed once and then passed. Say so in your report, and look at why if it happens twice.
- **Words too small**: `node tools/check-screens.mjs --small <game>` lists each one and where it is. The check opens a game's first screens only, so look at its shops, pause and end screens yourself.
- **A limit was passed** (`tools/targets.json`): make the game lighter or the words bigger. Raise a limit only on purpose, and say why in the pull request. When a number gets better, tighten its limit in the same change.

If you find a bug that your change didn't cause, report it. Don't hide it by changing the test.

## Targets

| What | Target | Checked here? |
| --- | --- | --- |
| Smallest words | 24 px on a 1080p TV (16 px in the TV view, which is 1280 wide), 16 px on a phone | Yes, for words on the page. Shown when short of the target, fails when worse than today |
| Fits the screen | No scrolling at any size | Yes |
| Words near a TV's edge | None in the outer 5% | Shown, doesn't fail |
| Pictures to look at (Skewer Crew) | At most 30 in the first minute and 34 when busy, with a little more allowed for faded ones | Yes |
| Drawing commands in one picture | No more than each game's limit | Yes. It hints at speed and doesn't measure it |
| Download size | No more than each game's limit | Yes |
| Flashing (Crosswalk Crew, Fire Truck Crew, Home Run Crew, Leap Street one button) | None that spreads or repeats | Yes. It is not a medical promise |
| Frame rate on the TV | 60, and never under the last reading in `tools/targets.json` | **No. Only the real TV can say** |

Frame rate on this computer says nothing about the Chromecast. A change that looked faster here has been slower on the TV before.

## Only real hardware can check

Frame rate and stutter on the TV, the real remote, real phones joining over real Wi-Fi, iPhone and iPad (Safari), sound by ear, a real one-button switch, and whether a child enjoys it. **Ask before any TV test**: someone may be using it. When you do get a reading, put it in `tools/targets.json` with the version and the date.

## Other tools, when you need them

- Difficulty: `tools/horde/camp.js`, `tools/fence-sim.mjs`, `tools/sprout-sim.mjs` print win rates and lengths for you to judge. Only broken or endless levels fail the check.
- Every House Horde screen as a picture: `node tools/horde/shots.js`. These need `NODE_PATH=$(npm root -g)`.
- After a change to colors: `node tools/colorblind.mjs`. It must know every new game.

## A new game

Add it to `PAGES` in `tools/check-screens.mjs`, to `TESTS` in `tools/check.mjs` with its own test, and give it limits in `tools/targets.json`. Until it has a size limit, the check fails.

## Report

Say what you ran, what passed, what was skipped, and what is still untested on real hardware.
