# House Horde

A family crowd-shooter for the living room. Plain static files, no build step on the host.

- `index.html` is the whole game (built from `game-source.js` and `shell-source.html`; do not edit it by hand).
- `music.mp3` is the soundtrack; `boss3.mp3`, `boss2.mp3` and `boss.mp3` are the boss tracks for the Laundry Room, Kitchen and Toy Room (tags stripped). All must sit next to `index.html`. `fonts/baloo2.woff2` is the Baloo 2 font (Open Font License).
- `manifest.webmanifest`, `sw.js` and `icons/` make it installable and playable offline.
- Add `#tv` to the address for the split-screen TV view.
- `start.html`, `controller.html` and `link.js` (phone as a controller) come from the TV app; the installed app opens on `start.html`, and `index.html?play` goes straight to the game.

All paths are relative, so the site works from any folder (for example a GitHub Pages project site).
New pages such as `clone.html`, a Cast receiver or a phone controller can be dropped in next to `index.html`;
the service worker saves any page from this site the first time it is opened. Bump `VERSION` in `sw.js` on each release.
