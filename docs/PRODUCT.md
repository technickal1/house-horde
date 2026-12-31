# Product principles

What the games in this repo are for, and the rules that settle a choice when two good ideas pull apart. How each game works is in the [README](../README.md). How things look is in [DESIGN.md](DESIGN.md). What is stored and sent is in [SECURITY.md](SECURITY.md).

These are decisions the owner has already made. Add a rule here when the owner decides one, not before.

## Who it is for

One family room: people of different ages and skills, one TV, and whatever phones and tablets are around. The games are The Henry Story, a set of small games with one title screen (`games/`): House Horde, Sprout Swap, Leap Street, Riff Pals, Fence Hoppers, Crosswalk Crew, Skewer Crew, Fire Truck Crew, Home Run Crew, Sew Many and Tinsel Time (Christmas party games), plus Clunker Dash from its own repo.

## Principles

1. **Together first.** Where a game has teams, Teamwork is the default and Rivals is the other choice. Teamwork means one shared goal, not the same game side by side.
2. **Everyone gets a seat of their own.** The TV remote and every phone are separate players. Nobody shares a player by accident, and a remote nobody touches steps out of the way.
3. **One button can be enough.** In Crosswalk Crew, Fire Truck Crew, Home Run Crew and Leap Street's one-button mode, one button does everything, menus included, with no holds, double presses or quick presses. In the three crew games the one-button player has a job the team needs, not a spare one.
4. **Simple beats more.** Crosswalk Crew was cut back because too much was happening. Don't add removed extras back unasked. It now has a one-button game, which stays that simple, and a Teamwork game beside it where every player stops the cars for the others. Fire Truck Crew has the same pair: One button stays, and in Teamwork everybody has a hose and big fires need two people. Home Run Crew has the same two: One Button (one swings, the others run) and Teamwork, a motion-sports style game where everyone bats, runs and catches on timing. Show what to do now, and leave the rest out.
5. **Calm games stay calm.** Crosswalk Crew, Skewer Crew, Fire Truck Crew and Home Run Crew have no way to lose (Home Run Crew's Real game has a goal to reach). Helpers cover for a slow or resting player. A slip may cost a moment (food left too long on Skewer Crew's grill burns and is made again), never the night. House Horde and the runners may be hard, but a wall that stops people is a bug to measure and fix.
6. **Original.** Each game has its own theme, art and two-word name, and the name is checked for clashes before building. A genre is fine to learn from; another game's art, names and levels are not ours to use.
7. **Plays with no internet.** Once a game has been opened online, everything on that device works offline. Phones as controllers on the website are the one exception, because they find the TV through an internet relay.
8. **Saves are precious.** An update never loses progress. Convert old saves, keep each game's save prefix, never change an app ID that people have installed, and back up before a risky change.
9. **Nothing to buy, nothing collected.** As built today there are no ads, purchases, accounts or tracking. Changing that is the owner's call, and the privacy policy changes first.
10. **Never a medical promise.** Our flashing checks are checks on our own work. Never call a game medically safe or seizure safe.

## What to work on first

1. Bugs and anything that stops play.
2. Speed on the Chromecast, the slowest device we play on.
3. Being readable and feeling good from the couch.
4. New content.

Work in small versions. Measure before and after: bot runs for balance, frame rate for speed, screenshots for layout. A test on a computer has not predicted the TV's speed before, so say what was not tried on real hardware.

## A new game is ready when

- it has its own folder, save prefix, manifest and icons, and a card in `games/`;
- phones, remote and touch each work, or the README says which don't yet;
- it follows [DESIGN.md](DESIGN.md) and passes `node tools/colorblind.mjs` with its colors added;
- it plays offline (`node tools/offline-test.mjs`);
- it has a test that plays it, and a README section with its rules, hooks and tests;
- everything borrowed is listed in a `CREDITS.txt` with its license.

## Not decided yet

- Whether every game should get a one-button way to play, or only the ones built for it.
- A frame rate every game must hold on the Chromecast. About 50 a second has been the working target.
- Which Fence Hoppers look stays, Blocks or Paper.
