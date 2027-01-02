// Gathers the web files each app plays, into play/build/<app>/, and changes only what an app needs changed.
//   node play/sync.mjs [app ...] [--clunker ../clunker-dash-tv]
// The games themselves are not edited. Each change below must find what it expects, or this stops, so a game that
// moved on can't slip through half changed. An app marked "family" in apps.json is for the TV at home, not the store: it
// keeps every game's own music, names and the Clone style. At the end the result is searched for anything that must not ship.
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), REPO = path.dirname(HERE);
const conf = JSON.parse(fs.readFileSync(path.join(HERE, 'apps.json'))), args = process.argv.slice(2);
const ci = args.indexOf('--clunker'), CLUNKER = path.resolve(ci < 0 ? path.join(REPO, '../clunker-dash-tv') : args.splice(ci, 2)[1]);
const want = args.length ? args : Object.keys(conf.apps);

/** What each game is made of. from = its folder; files and folders are copied, and nothing else is. */
const PARTS = {
  'house-horde': { from: REPO, wide: true, take: ['index.html', 'controller.html', 'paper.js', 'showcase.js', 'qr.js', 'three.min.js', 'music.mp3', 'boss.mp3', 'boss2.mp3', 'boss3.mp3', 'fonts', 'icons'] },
  'sprout-swap': { from: path.join(REPO, 'sprout-swap'), take: ['index.html', 'controller.html', 'board.js', 'levels.js', 'art.js', 'game.js', 'link.js', 'qr.js', 'music.mp3', 'sfx', 'fonts', 'icons', 'CREDITS.txt'] },
  'fence-hoppers': { from: path.join(REPO, 'fence-hoppers'), take: ['index.html', 'controller.html', 'art.js', 'audio.js', 'blocks-view.js', 'blocks.js', 'cast.js', 'game.js', 'glb.js', 'kit.js', 'link.js', 'qr.js', 'run.js', 'three.module.min.js', 'three-LICENSE.txt', 'music.mp3', 'fonts', 'icons', 'models', 'paper', 'CREDITS.txt'] },
  'leap-street': { from: path.join(REPO, 'leap-street'), take: ['index.html', 'game.js', 'shapes.js', 'together.js', 'models.js', 'one', 'three.module.min.js', 'three-LICENSE.txt', 'sfx', 'icons', 'CREDITS.txt'] },
  'riff-pals': { from: path.join(REPO, 'riff-pals'), shared: ['fonts'], take: ['index.html', 'controller.html', 'art.js', 'audio.js', 'chart.js', 'game.js', 'link.js', 'qr.js', 'music', 'icons', 'CREDITS.txt'] },
  // Everything in the folder but what only the website needs.
  ...Object.fromEntries(['skewer-crew', 'crosswalk-crew', 'fire-truck-crew', 'home-run-crew', 'sew-many'].map(g => [g, { from: path.join(REPO, g), take: fs.readdirSync(path.join(REPO, g)).filter(f => !/^(manifest\.webmanifest|sw\.js)$/.test(f)) }])),
  'tinsel-time': { from: path.join(REPO, 'tinsel-time'), take: fs.readdirSync(path.join(REPO, 'tinsel-time')).filter(f => !/^(manifest\.webmanifest|sw\.js|start\.html)$/.test(f)) },
  'clunker-dash': { from: CLUNKER, wide: true, take: null }, // its page lists its own scripts: see clunkerFiles
};
/** Music a store app may not carry yet: nobody has the page it came from, so its licence isn't known. A track that is
 * cleared stands in under the same file name. When one is cleared: credit it in the game's CREDITS.txt and drop it here. */
const CLEARED = { loop: [path.join(REPO, 'fence-hoppers/music.mp3'), '"Game - Game Music" by kulishov, https://pixabay.com/music/video-games-game-game-music-645595/ (Pixabay Content License)'], boss: [path.join(REPO, 'boss3.mp3'), ''] };
const STAND_IN = { 'house-horde': { 'music.mp3': 'loop', 'boss.mp3': 'boss', 'boss2.mp3': 'boss' }, 'clunker-dash': { 'music.mp3': 'loop' } };
const read = f => fs.readFileSync(f, 'utf8'), stop = m => { throw new Error(m); };
const edit = (f, changes) => { let t = read(f); for (const [a, b, n = 1] of changes) { const hits = typeof a === 'string' ? t.split(a).length - 1 : (t.match(new RegExp(a.source, a.flags.replace('g', '') + 'g')) || []).length; if (n !== 'any' && hits !== n) stop(`${path.relative(HERE, f)}: expected ${n} of ${String(a).slice(0, 70)}, found ${hits}`); t = typeof a === 'string' ? t.split(a).join(b) : t.replace(a, b); } fs.writeFileSync(f, t); };
const clunkerFiles = () => [...new Set([...read(path.join(CLUNKER, 'index.html')).matchAll(/<script src="([\w.-]+\.js)"/g)].map(m => m[1]).filter(f => f !== 'update.js'))].concat('index.html', 'controller.html', 'music.mp3', 'sfx', 'fonts', 'icons', 'thumbs');
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);

/** Our script goes first in the page; the web app manifest and the page's own network rule go with it. */
function page(f, depth, wide) {
  const up = '../'.repeat(depth);
  edit(f, [[/<head>/, `<head><meta http-equiv="Content-Security-Policy" content="connect-src 'self' data: blob:"><script src="${up}ths-app.js"${wide ? ' data-wide="1280"' : ''}></script>`], [/<link rel="manifest"[^>]*>/, '', 'any'], [/<meta name="claude:[^>]*>/, '', 'any']]);
}
function link(game, dst) { // the same calls over home Wi-Fi, plus the game's own words for its two ways to play
  const modes = /  \/\*\* Party kit standard[\s\S]*?\n  window\.hhModes = \{[\s\S]*?\n  \};\n/.exec(read(path.join(PARTS[game].from, 'link.js')));
  if (!modes && game !== 'house-horde') stop(game + ': no hhModes in link.js');
  fs.writeFileSync(path.join(dst, 'link.js'), read(path.join(HERE, 'web/ths-link.js')) + (modes ? '(() => {\n' + modes[0] + '})();\n' : ''));
}
const NAME = Buffer.from('Tmljaw==', 'base64').toString(); // a first name in some games' comments; it doesn't ship, and isn't spelled out here
const SITE = /\bSITE = [^\n]*?'https:\/\/(technickal1\.github\.io|tv\.clunkerdash\.com)\/[^']*';/; // Clunker Dash has a website of its own
const SITE_TO = 'SITE = { toString: () => window.thsSite ? thsSite() : "" };';
// Google's TV rules: Back may not go round in circles. At home it opens and closes the pause card; in the store apps a
// second press leaves the round.
const BACK = {
  'sprout-swap': ["if (mode === 'pause') { act('resume'); return true; }", "if (mode === 'pause') { showMap(LEVELS.indexOf(level)); return true; }"],
  'fence-hoppers': ["if (mode === 'pause') { resume(); return true; }", "if (mode === 'pause') { quit(); return true; }"],
  'riff-pals': ["if (!card.hidden && paused) return resume();", "if (!card.hidden && paused) return title();"],
  'crosswalk-crew': ["if (mode === 'pause') { resume(); return true; }", "if (mode === 'pause') { title(); return true; }"],
  'tinsel-time': ["if (mode === 'play') { paused = !paused;", "if (mode === 'play') { if (paused) lobby(); else paused = true;"],
  'sew-many': ["if (mode === 'rest') { act('resume'); return true; }", "if (mode === 'rest') { title(); return true; }"],
  'clunker-dash': ["function back() {\n  if (S.mode === 'pause') choose('resume');", "function back() {\n  if (S.mode === 'pause') choose('title');"],
};
/** Phones get only the files in the game's own folder, so the fonts its phone page uses go in there. */
const ownFonts = d => { fs.mkdirSync(path.join(d, 'fonts')); for (const f of ['grandstander.woff2', 'fredoka-numbers.woff2']) fs.copyFileSync(path.join(REPO, 'fonts', f), path.join(d, 'fonts', f)); };
const CHANGE = {
  'sew-many'() {}, // one screen, no phones: nothing to change
  'house-horde'(d, depth, family) {
    const bot = family ? [] : [[/\bClaude\b/g, 'Robo', 'any']], phones = [
      ['</head>', '<script>if(window.thsApp&&thsApp.tv())document.write(\'<link rel="stylesheet" href="hh-tv.css">\')</script></head>'],
      ['</body>', '<script src="link.js"></script><script src="hh-phones.js"></script><script>if(window.thsApp&&thsApp.tv())document.write(\'<script src="hh-tv.js"><\\/script><script src="hh-host.js"><\\/script>\')</script></body>'],
    ];
    link('house-horde', d);
    for (const f of ['phones.js', 'tv.js']) fs.copyFileSync(path.join(REPO, 'cast', f), path.join(d, 'hh-' + f));
    edit(path.join(d, 'hh-phones.js'), [["call('hhPhones', url,", "call('hhPhones', url(),"]]); // the address can change while the game is on
    edit(path.join(d, 'hh-tv.js'), [["/\\/controller\\.html$/", "/\\/controller\\.html(#\\d+)?$/"], ...bot, ['or type this in the app', 'then this code, if it asks'], ["' or app code '", "', code '"], [/^\/\/ A copy of[^\n]*\n/, '']]);
    fs.copyFileSync(path.join(HERE, 'web/hh-phones.js'), path.join(d, 'hh-host.js'));
    edit(path.join(d, 'index.html'), [
      ...(family ? [] : [['const CLONE_READY=true;', 'const CLONE_READY=false;'], ["n:'Claude'", "n:'Robo'"]]), ...bot, ...phones,
    ]);
    fs.copyFileSync(path.join(REPO, 'cast/tv.css'), path.join(d, 'hh-tv.css'));
    edit(path.join(d, 'controller.html'), [["const app=location.protocol==='https:'", 'const app=true'], ["let code='',tries=0", "let code=(location.hash.match(/^#(\\d{4})$/)||[])[1]||'',tries=0"], ...bot]);
    if (family) { const f = path.join(d, 'clone.html'); fs.copyFileSync(path.join(REPO, 'clone.html'), f); edit(f, [...phones, ['href="house-horde.html"', 'href="index.html"']]); page(f, 0, true); }
  },
  'sprout-swap'(d) { link('sprout-swap', d); edit(path.join(d, 'game.js'), [[SITE, SITE_TO]]); },
  'fence-hoppers'(d) { link('fence-hoppers', d); edit(path.join(d, 'game.js'), [[SITE, SITE_TO]]); },
  'leap-street'(d, depth) { page(path.join(d, 'one/index.html'), depth + 1, false); }, // the one-button mode is its own page
  'skewer-crew'(d) { // made for touch, so a TV remote moves a ring from button to button (phones get only this folder's files: the fonts go in there)
    link('skewer-crew', d); edit(path.join(d, 'party.js'), [[SITE, SITE_TO]]);
    fs.mkdirSync(path.join(d, 'fonts')); for (const f of ['grandstander.woff2', 'fredoka-numbers.woff2']) fs.copyFileSync(path.join(REPO, 'fonts', f), path.join(d, 'fonts', f)); edit(path.join(d, 'style.css'), [['../fonts/', 'fonts/', 2]]);
    fs.copyFileSync(path.join(HERE, 'web/ths-remote.js'), path.join(d, 'ths-remote.js')); edit(path.join(d, 'index.html'), [['</body>', '<script src="ths-remote.js"></script></body>']]);
  },
  'crosswalk-crew'(d) { link('crosswalk-crew', d); edit(path.join(d, 'game.js'), [[SITE, SITE_TO]]); },
  'home-run-crew'(d) { link('home-run-crew', d); edit(path.join(d, 'game.js'), [[SITE, SITE_TO]]); },
  'fire-truck-crew'(d) { link('fire-truck-crew', d); edit(path.join(d, 'game.js'), [[SITE, SITE_TO]]); },
  'riff-pals'(d) { link('riff-pals', d); ownFonts(d); edit(path.join(d, 'controller.html'), [['../fonts/', 'fonts/', 2]]); edit(path.join(d, 'game.js'), [[SITE, SITE_TO]]); },
  'tinsel-time'(d) {
    link('tinsel-time', d); ownFonts(d); edit(path.join(d, 'look.css'), [['../fonts/', 'fonts/', 2]]);
    edit(path.join(d, 'photos.html'), [[/<link rel="manifest"[^>]*>/, '']]);
    edit(path.join(d, 'game.js'), [["new URL('controller.html#' + hhTicket, location.href).href", "(window.thsSite ? thsSite() : '') + 'controller.html#' + code"], ['Phones need the internet to join', 'Phones need the Wi-Fi to join']]);
  },
  'clunker-dash'(d) {
    link('clunker-dash', d);
    edit(path.join(d, 'game.js'), [[SITE, SITE_TO], // no code to scan until this device is on the network
      [/  const url = SITE \+ 'controller\.html#' \+ (roomCode|\(window\.hhTicket \|\| roomCode\));\n/, "  $('join').hidden = !host; if (!host) return;\n  const url = SITE + 'controller.html#' + roomCode;\n"], ['.then(h => { host = h; })', '.then(h => { host = h; showJoin(); })']]);
    edit(path.join(d, 'index.html'), [[/<script src="update\.js"><\/script>/, '']]);
    edit(path.join(d, 'controller.html'), [[/<script src="cast\.js"><\/script>/, ''], [/\nhhCastSender\([^\n]*/, '\n$(\'castTv\').hidden = true;']]);
    for (const f of walk(d).filter(f => /\.(js|html|txt)$/.test(f))) edit(f, [[new RegExp(`\\b${NAME}'s\\b`, 'g'), 'our', 'any'], [new RegExp(`\\b${NAME}\\b`, 'g'), 'us', 'any']]); // comments only: names stay out of what ships
  },
};

/** The page behind the small i on phones and tablets: the privacy policy (Google wants it in the app too), credits and licences. */
const POLICY = read(path.join(HERE, 'web/privacy.html')), CSS = read(path.join(HERE, 'web/about.css'));
const paper = (title, body) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title><style>${CSS}</style></head><body>\n${body}\n</body></html>\n`;
function about(app, out) {
  const esc = t => t.replace(/^\uFEFF/, '').replace(/[&<]/g, c => c === '&' ? '&amp;' : '&lt;'), first = t => t.replace(/^\uFEFF/, '').split('\n')[0];
  const ofl = read(path.join(REPO, 'sprout-swap/fonts/LILITA-OFL.txt')), at = ofl.indexOf('This Font Software'), g = app.games;
  const fonts = ['Copyright 2020 The Grandstander Project Authors (https://github.com/Etcetera-Type-Co/Grandstander)', 'Copyright 2016 The Fredoka Project Authors (https://github.com/hafontia/Fredoka-One)', 'Copyright 2019 The Baloo 2 Project Authors (https://github.com/EkType/Baloo2)'];
  if (g.includes('sprout-swap')) fonts.push(first(ofl)); if (g.includes('clunker-dash')) fonts.push('Copyright 2020 The Kanit Project Authors (https://github.com/cadsondemak/kanit)', "Copyright 2012 The Faster Project Authors (https://github.com/etunni/faster), with Reserved Font Name 'Faster'");
  if (at < 0) stop('no font licence');
  const credits = g.map(x => path.join(PARTS[x].from, 'CREDITS.txt')).filter(f => fs.existsSync(f)).map(f => `<pre>${esc(read(f))}</pre>`).join('')
    + (!app.family && g.some(x => STAND_IN[x]) && !g.includes('fence-hoppers') ? `<pre>Music: ${esc(CLEARED.loop[1])}</pre>` : '');
  const home = `<a class="home" href="../${(app.start || conf.games[g[0]].start)}?play">◀ ${app.name}</a>`;
  fs.cpSync(path.join(REPO, 'fonts/grandstander.woff2'), path.join(out, 'fonts/grandstander.woff2')); fs.mkdirSync(path.join(out, 'about'), { recursive: true });
  fs.writeFileSync(path.join(out, 'about/index.html'), paper('Privacy and credits', `${home}\n${POLICY}<hr>\n<h1>Credits</h1>${credits}\n<h2>Fonts</h2><p>${fonts.map(esc).join('<br>')}</p><pre>${esc(ofl.slice(at))}</pre>\n<h2>Three.js</h2><pre>${esc(read(path.join(REPO, 'leap-street/three-LICENSE.txt')))}</pre>\n${home}`));
}
// The same policy on the website, for the link in the store. It goes live with the next push to main.
fs.mkdirSync(path.join(REPO, 'privacy'), { recursive: true }); fs.writeFileSync(path.join(REPO, 'privacy/index.html'), paper('Privacy policy: The Henry Story games', POLICY));

for (const name of want) {
  const app = conf.apps[name] || stop('No app called ' + name), out = path.join(HERE, 'build', name);
  fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
  for (const g of app.games) {
    const p = PARTS[g], dst = path.join(out, conf.games[g].dir); fs.mkdirSync(dst, { recursive: true });
    for (const f of p.take || clunkerFiles()) fs.cpSync(path.join(p.from, f), path.join(dst, f), { recursive: true });
    for (const f of p.shared || []) fs.cpSync(path.join(REPO, f), path.join(out, f), { recursive: true });
    for (const [f, by] of Object.entries(!app.family && STAND_IN[g] || {})) { if (!fs.existsSync(path.join(dst, f))) stop(`${g} has no ${f} to stand in for`); fs.copyFileSync(CLEARED[by][0], path.join(dst, f)); }
    CHANGE[g](dst, conf.games[g].dir ? 1 : 0, app.family); if (BACK[g]) edit(path.join(dst, 'game.js'), [BACK[g]]);
    page(path.join(dst, 'index.html'), conf.games[g].dir ? 1 : 0, p.wide);
    if (fs.existsSync(path.join(dst, 'controller.html'))) edit(path.join(dst, 'controller.html'), [[/<link rel="manifest"[^>]*>/, '', 'any']]);
  }
  if (app.start) { // the picker, with a card for each game this app holds
    fs.cpSync(path.join(REPO, 'games'), path.join(out, 'games'), { recursive: true }); for (const f of ['manifest.webmanifest', 'sw.js', 'cast-room.js']) fs.rmSync(path.join(out, 'games', f));
    fs.cpSync(path.join(REPO, 'fonts'), path.join(out, 'fonts'), { recursive: true });
    const f = path.join(out, 'games/index.html'), cards = { 'house-horde': 'hh', 'sprout-swap': 'ss', 'leap-street': 'ls', 'riff-pals': 'rp', 'fence-hoppers': 'fh', 'clunker-dash': 'cd', 'skewer-crew': 'sc', 'crosswalk-crew': 'cc', 'fire-truck-crew': 'ft', 'home-run-crew': 'hr', 'tinsel-time': 'tt', 'sew-many': 'sm' };
    edit(f, Object.entries(cards).filter(([g]) => !app.games.includes(g)).map(([, c]) => [new RegExp(`<a class="${c}"[^\\n]*</a>\\n`), '']));
    edit(f, [['href="../start.html"', 'href="../index.html"', app.games.includes('house-horde') ? 1 : 0], ['href="../tinsel-time/start.html"', 'href="../tinsel-time/index.html"', app.games.includes('tinsel-time') ? 1 : 0], ['href="https://tv.clunkerdash.com/"', 'href="../clunker-dash/"', app.games.includes('clunker-dash') ? 1 : 0]]);
    edit(f, [['<script src="../cast.js"></script><script src="cast-room.js"></script>\n', '']]); // casting is for the website
    if (!app.games.includes('clunker-dash')) fs.rmSync(path.join(out, 'games/icons/clunker-dash.png'));
    if (app.name !== 'The Henry Story') edit(f, [['>The Henry Story<', `>${app.name}<`, 2]]);
    page(f, 1, false);
  }
  fs.copyFileSync(path.join(HERE, 'web/ths-app.js'), path.join(out, 'ths-app.js'));
  about(app, out);
  // Nothing may reach the internet, and no private or borrowed name may ship. (The last three are the store's concern.)
  const bad = [];
  for (const f of walk(out).filter(f => /\.(js|html|css|txt)$/.test(f))) {
    const t = read(f);
    for (const re of [/wss?:\/\/(?!' \+)[\w.]+/, /technickal1/, /clunkerdash\.com/, /gstatic|googleapis/, new RegExp(`\\b${NAME}\\b`), /\bClaude\b/i, /MobControl/i, /rust-to-rocket/].slice(0, app.family ? 5 : 8)) { const m = re.exec(t); if (m) bad.push(`${path.relative(out, f)}: ${t.slice(Math.max(0, m.index - 50), m.index + 60).replace(/\s+/g, ' ')}`); }
  }
  if (bad.length) stop(name + ' must not ship with:\n  ' + bad.join('\n  '));
  // Every file a page or script asks for by name is there.
  for (const f of walk(out).filter(f => f.endsWith('.html'))) for (const m of read(f).matchAll(/<(?:script|link|img|a)\b[^>]*?(?:src|href)="([^"#?:]+)(?:[?#][^"]*)?"/g)) {
    if (/^(controller|start|index)\.html$/.test(m[1]) || m[1].includes("${")) continue;
    let t = path.join(path.dirname(f), m[1]); if (m[1].endsWith('/')) t = path.join(t, 'index.html');
    if (!fs.existsSync(t)) stop(`${name}: ${path.relative(out, f)} asks for ${m[1]}, which isn't in the app`);
  }
  for (const f of walk(out).filter(f => f.endsWith('.js') && !/three/.test(f))) for (const m of read(f).matchAll(/from ['"](\.[^'"]+)['"]/g)) if (!fs.existsSync(path.join(path.dirname(f), m[1]))) stop(`${name}: ${path.relative(out, f)} imports ${m[1]}, which isn't in the app`);
  const files = walk(out); console.log(`${name.padEnd(13)} ${String(files.length).padStart(3)} files, ${(files.reduce((n, f) => n + fs.statSync(f).size, 0) / 1e6).toFixed(1)} MB`);
}
