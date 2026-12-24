# The Henry Story games

Small family games as plain web pages, one folder each, with House Horde at the top. The [README](README.md) has each game's files, rules, hooks and tests: read that game's section before changing it.

Read the guide that fits before you start:

- [docs/PRODUCT.md](docs/PRODUCT.md): who the games are for, what comes first, when a new game is ready. Read it before adding or cutting a feature.
- [docs/DESIGN.md](docs/DESIGN.md): text size, color, motion, controls, art and speed. Read it before changing anything a player sees or presses.
- [docs/SECURITY.md](docs/SECURITY.md): what is stored and sent, and the rules for it. Read it before touching phones, saves, `play/` or publishing.

After changing any game, or anything games share, run `node tools/check.mjs --changed` and follow the `verify` skill (`.claude/skills/verify/SKILL.md`). Pull requests have no automatic tests.

Always true:

- This repo and its website are public. Keep names of real people, home and network details, and open security weaknesses out of files, commits and pull requests.
- Every push to `main` publishes the website. This file, the README, `docs/` and `play/` are left out of it; every other top-level file and folder is served.
- `index.html` is built from sources kept outside this repo. Don't edit it by hand.
- When the owner decides something new, update the guide in the same change. Leave open questions under "Not decided yet".
