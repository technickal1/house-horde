# Security and privacy

What the games store and send, who could cause trouble, and the rules that keep players safe. Read this before touching phone pairing, saves, the store apps or the publish step.

**This file is public. Never write an open weakness here, in an issue, in a commit message or in a pull request.** Tell the owner in private. Fix first, then describe the fix.

## What we protect

1. The people playing, children above all: who they are, and who can reach them.
2. Their home network and their devices.
3. Their saves.
4. The website, the app IDs and the key that signs the store apps.

There are no accounts, payments, ads, analytics, chat or server of ours, so there is no database of players to steal. Keep it that way.

## What is stored, and where

Everything is in the browser's storage on the device, under a prefix for each game (`hh-`, `ss-`, `ls-`, `rp-`, `fh-`, `cc-`, `sc-`, `ft-`, `tt-`, `sm-`, and `gr-` for the title screen):

- progress, scores and settings;
- player names, faces and colors that people pick;
- on the TV, a long random secret for pairing (the QR code holds a different one, new each time the game opens); on a phone, its own random ID and the secret and name of the TV it joined.

All the games on this website share one address, so each can read the others' storage. Treat them as one app: a careless script in one is a problem for all.

## What is sent

| Version | How a phone reaches the TV | What leaves the home |
| --- | --- | --- |
| **Website, House Horde** | The two find each other through public message relays, then talk directly over the home network. | Encrypted pairing messages, through the relays. |
| **Website, the other games with phones** | The same. If the direct link can't be made, a phone that scanned the QR code, or has joined before, plays on through the relays. The four digits only work over a direct link. | Encrypted pairing messages, and encrypted play messages when the relays carry them. |
| **Google Cast** (the Game Room with every game, and the start pages of House Horde and Tinsel Time) | Google's Cast service starts the game on the TV and hands the pairing to the phones that cast to it. A phone can name only a game from the list in `cast/index.html`, and press only the arrows, OK and Back. | What Google's Cast needs, and those presses. `games/`, the two `start.html` pages and `cast/` load Google's Cast script. Clunker Dash is shown from its own website. |
| **Store apps** (`play/`) | The app serves the controller page itself over the home network. It isn't encrypted, so it suits a network you trust. | Nothing the games send. Android's own backup may copy saves to the player's Google account. |

**Photos of faces** (Tinsel Time: a player's own, and other people's for Nice List) are taken or picked by the player, saved only in that phone's browser, and sent only to the TV it joined, over the direct home link. They never go through the relays, the website or this repo. The TV checks each one (a JPEG, a small size, read before it is opened), draws it again, and keeps it in memory until the page closes. No other phone receives them.

Play messages hold button presses, the name and look a player picks, and the kind of device. The relays are run by other companies, which can see that a device connected and its internet address.

The family's Game Room app (`play/gameroom.sh`) works like the store apps. The older TV apps for single games are built outside this repo and follow the same rules.

## Who could cause trouble

| Who | What they might try | What stands in the way |
| --- | --- | --- |
| Someone who wants to join a game that isn't theirs | Guess or watch for a room | A new code each time a game opens, a long random secret after the first join, encrypted messages, a room name for each game. The store apps answer only home addresses, one wrong guess at a time. |
| A phone that sends bad messages | Break the game, or put code on the TV | Short messages only, fixed patterns, limited phones, and names shown as text, never as page code. |
| A web page open on a home device | Talk to a store app's server | It checks the address and the page a request comes from, and hands out only the controller's files. |
| Someone who changes what we publish | Put bad code on every device | Only `main` publishes. Libraries and fonts are kept in the repo, not loaded from other sites. |
| Us, by accident | Publish a name, a key or a home detail | The rules below, and the search at the end of `play/sync.mjs`, which stops a store build that holds a private name or an outside address. |

## Rules

These come from the owner's decisions, the privacy policy and how the code works today. Keep them true.

1. **Joining a room gives a controller, nothing more.** A phone can play, use the menus and edit players. Never let a message read other saves, open an address, run code or reach files.
2. **Check every message.** Limit its length, match it against a fixed pattern, and accept only choices the game offers. It goes both ways: phone pages check what the TV sends. Put every value from a message on the page with `textContent` or `esc()`, numbers and button names too, and colors through `hex()`.
3. **Use the browser's secure random numbers** for codes and secrets. The four digits are for people to type at home: never send a secret or play through a relay on the strength of them.
4. **Collect nothing.** No analytics, tracking or outside scripts. Cast is the one exception, on its own pages. The lab test page in `lab/` also loads from outside and is not part of any game.
5. **Store apps stay off the internet.** They ask for no location, camera, microphone, contacts or files, and open no outside links.
6. **The policy comes first.** The privacy policy (`play/web/privacy.html`) and the store answers (`play/store/forms.md`) must be true of the version being shipped. If data handling changes, change them before it ships.
7. **Nothing private in the repo.** No names of real people, home addresses, network details, device names or photos, in code, comments, tests, screenshots or commits. Made-up default names only.
8. **No keys in the repo.** The store signing key and its passwords come from the environment at build time (`play/README.md`).
9. **Clean up only your own.** A game's service worker removes only its own saved copies, and a game writes only under its own prefix. House Horde's pages share `hh-`.

## Before you ship a change to pairing, saves or the store apps

- `node play/tests/phones.mjs` joins phones through the store apps' real server, wrong codes included.
- `node tools/pair-test.mjs` pairs phones in every game here by QR code and by digits, with and without a direct link.
- `node tools/phone-text-test.mjs` checks that phone pages show every value from the TV as text. Give it a message that holds each new field.
- The game's own party test (`tools/*-party.mjs`, `tools/horde/party.js`) joins phones on the website version.
- `node play/sync.mjs` stops on private names and outside addresses.
- Try an old save, and a phone that was paired before the change.

## Not decided yet

- A private address where someone outside can report a problem.
- A privacy page for the website. The current policy covers the Android apps, which don't use the relays or Cast.
