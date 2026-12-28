# The apps

One Android project that makes eight apps out of the web games: Game Room, the family's own TV app with every game, and seven for the Play Store: The Henry Story, which holds several games, and each game by itself. The games stay where they are and are not edited for the store; `sync.mjs` copies them and changes what a store app needs changed.

| File | What it is |
| --- | --- |
| `apps.json` | the apps: permanent ID, name, color, icon, games inside; `family` marks the one that stays at home |
| `gameroom.sh` | builds Game Room and puts it on the TV |
| `sync.mjs` | gathers each app's web files into `build/<app>/`, and refuses anything that must not ship |
| `web/` | what the store apps add: the link between page and app, phones over home Wi-Fi, the privacy policy |
| `android/` | the app itself: one screen that plays the files, for phones, tablets and Google TV |
| `art.mjs` | draws launcher icons, TV banners and store graphics |
| `shots.mjs` | takes store screenshots |
| `store/` | listings, form answers and graphics to upload |
| `tests/` | opens every app in a browser, and joins phones through the app's real server |

## Game Room, for the TV at home

`play/gameroom.sh` builds it and installs it in the background, without opening it, on the device named in `ANDROID_SERIAL`. It opens on the picker from `games/`, and Back from any game leads there again.

- It holds every game with a card in `games/`, with each game's own music and House Horde's Clone style, which the store apps leave out.
- Phones join over the home Wi-Fi, as in the store apps. Nothing needs the internet. The games are inside the app, so a changed game reaches the TV with the next `gameroom.sh`, or with its own app's install.
- **Progress stays where it is.** House Horde, Clunker Dash, Sprout Swap, Fence Hoppers and Leap Street have older TV apps of their own, with the family's saves in them. When one is on the TV, its card opens that app, and Back out of it leads to the list again (`installed` in `apps.json`). So keep them installed and keep updating them. Without it, the copy inside Game Room plays, with a save of its own.
- Skewer Crew is made for touch, so there the remote moves a ring from button to button (`web/ths-remote.js`). While everybody plays on phones the ring stays away until somebody presses the remote. `noring` after the # hides the ring, to compare speed. If the game gets a `window.onRemoteKey`, that takes over.
- **Build it on the same computer every time.** It is signed with that computer's own debug key, and Android refuses an update signed with another one. Removing the app to get around that deletes its saves.
- A new game: add its card in `games/`, its folder to `games` in `apps.json` and to Game Room's list, its files to `PARTS`, its link to `CHANGE`, and its card's class to `cards` in `sync.mjs`.

## Build

Needs Node 22, Java 21, the Android SDK (`ANDROID_HOME`) and the clunker-dash-tv repo next to this one.

```
node play/sync.mjs
cd play/android
./gradlew assembleHenrystoryDebug    # an app to try, installs beside the store one
./gradlew bundleHenrystoryRelease    # the file for the store
```

Swap `Henrystory` for `Sproutswap`, `Fencehoppers`, `Leapstreet`, `Riffpals`, `Clunkerdash` or `Househorde`. A new version always starts with `sync.mjs`.

The store takes signed files only. Set `THS_KEYSTORE`, `THS_KEYSTORE_PASSWORD` and, if they differ, `THS_KEY_ALIAS` and `THS_KEY_PASSWORD`, and raise `THS_VERSION_CODE` with every upload. **The key never goes in this repo.**

## Test

```
node play/tests/app.mjs       # every app on a TV, a phone and a tablet (name an app, and games in it, to run a part)
node play/tests/phones.mjs    # phones as controllers
```

They run in Chromium on a computer. Real remotes, Wi-Fi, speed and sound need a device.

## A game moved on and sync stops

That is its job: a change it makes to a game no longer finds what it expects. Look at the message, then fix the change in `CHANGE` or `BACK`, or add the new file to `PARTS`.

## Never change after the first upload

The IDs in `apps.json`, and `origin`: every save on every device belongs to them.

## Music that is still being cleared

`STAND_IN` in `sync.mjs` lists the tracks whose source page nobody has yet: House Horde's main tune, the Kitchen and
Toy Room boss tracks, and Clunker Dash's tune. Store apps play a cleared Pixabay track in their place; the web and TV
versions are unchanged. To clear one, find its page, add it to that game's `CREDITS.txt`, and take it out of `STAND_IN`.
