// Checks every game with one command:  node tools/check.mjs
//   node tools/check.mjs fence-hoppers riff-pals    only these games, and what they share with the rest
//   node tools/check.mjs --changed                  only the games that differ from origin/main
//   node tools/check.mjs --quick                    rules, colors, sizes and screens; no playing through (about 3 minutes; all of it takes about 10)
//   node tools/check.mjs --list                     what would run
// It runs the tests that each game already has, three at a time, and says plainly what failed. A test that fails is run
// once more by itself: if it passes then, it is marked "2nd try", which still deserves a look. Limits are in
// tools/targets.json. Each test's full output goes to OUT (default /tmp/check). Exit code 1 when anything failed.
// It can't check a real TV, phone, remote or Wi-Fi, how anything sounds, or whether it is fun.
import { spawn, execFileSync } from 'node:child_process'; import fs from 'node:fs'; import http from 'node:http'; import os from 'node:os'; import path from 'node:path';
const REPO = path.resolve(import.meta.dirname, '..'), OUT = process.env.OUT || '/tmp/check', PORT = 8765, LANES = 3;
const LIMITS = JSON.parse(fs.readFileSync(path.join(REPO, 'tools/targets.json'), 'utf8')), args = process.argv.slice(2), flag = f => args.includes('--' + f);
const GAMES = ['house-horde', ...fs.readdirSync(REPO).filter(d => fs.existsSync(path.join(REPO, d, 'manifest.webmanifest')))];
const PHONES = ['sprout-swap', 'fence-hoppers', 'crosswalk-crew', 'fire-truck-crew', 'home-run-crew', 'skewer-crew', 'tinsel-time', 'riff-pals']; // these pair with phones over the internet
const git = (...a) => execFileSync('git', a, { cwd: REPO, encoding: 'utf8' });

// ---- which games ----
/** Which games a changed file can affect. Words for people and store listings affect none. */
function touches(f) {
  const top = f.split('/')[0]; if (GAMES.includes(top)) return [top];
  if (/^(docs|\.claude|\.github|privacy|lab)$/.test(top) || /\.(md|txt)$/.test(f)) return [];
  if (/^(offline\.js|fonts\/)/.test(f) || /^tools\/(check|offline|colorblind|targets)/.test(f)) return GAMES; if (/^tools\/(pair-test|phone-)/.test(f)) return ['house-horde', ...PHONES];
  if (/^cast\.js$/.test(f)) return ['house-horde', 'games', 'tinsel-time'];
  if (/^cast\//.test(f)) return ['house-horde', 'games', 'tinsel-time'];
  if (/^play\//.test(f)) return ['play'];
  const tool = /^tools\/(\w+)/.exec(f)?.[1], own = { crosswalk: 'crosswalk-crew', fence: 'fence-hoppers', paper: 'fence-hoppers', fire: 'fire-truck-crew', homerun: 'home-run-crew', riff: 'riff-pals', sew: 'sew-many', skewer: 'skewer-crew', sprout: 'sprout-swap', tinsel: 'tinsel-time', calm: 'leap-street', leap: 'leap-street', horde: 'house-horde' }[tool];
  return tool ? (own ? [own] : []) : ['house-horde'];
}
let want = args.filter(a => !a.startsWith('--')); for (const a of args) if (/^--/.test(a) && !/^--(changed|quick|list)$/.test(a)) stop(`Unknown option ${a}`);
for (const w of want) if (!GAMES.includes(w)) stop(`No game called ${w}. Known: ${GAMES.join(', ')}`);
if (flag('changed')) {
  const base = git('merge-base', 'HEAD', 'origin/main').trim(), files = (git('diff', '--name-only', base) + git('ls-files', '--others', '--exclude-standard')).split('\n').filter(Boolean);
  want = [...new Set(files.flatMap(touches))]; if (!want.length) { console.log('No game changed since origin/main: nothing to check.'); process.exit(0); }
} else if (!want.length) want = GAMES;
function stop(m) { console.log(m); process.exit(2); }

// ---- the tests: [name, games it belongs to, command, extra judgement of its output] ----
const node = (...a) => ['node', ...a], any = GAMES, ALWAYS = [...GAMES, 'play'];
const clean = /^w\d steps \d+ errs \[\]$/;
/** These two print what they find but always exit 0. */
const fuzzOk = out => { const l = out.trim().split('\n'), bad = l.filter(x => !clean.test(x)); return bad.length ? bad[0].slice(0, 200) : l.length === 4 ? '' : 'not all four setups finished'; };
const campOk = out => /^ERR/m.test(out) ? /^ERR.*/m.exec(out)[0].slice(0, 200) : /STALL/.test(out) ? 'a level never ended' : (out.match(/\d+W\d+s/g) || []).length < 4 ? 'the bots hardly won a level' : '';
const STORE = path.join(REPO, '../clunker-dash-tv/index.html');
const TESTS = [
  ['colors', any, node('tools/colorblind.mjs')],
  ['files and sizes', ALWAYS, sizes],
  ['screens', any, node('tools/check-screens.mjs', ...want.filter(w => w !== 'play'))],
  ['sprout rules', ['sprout-swap'], node('tools/sprout-rules.mjs')],
  ['tinsel rules', ['tinsel-time'], node('tools/tinsel-rules.mjs')],
  ['riff rules', ['riff-pals'], node('tools/riff-rules.mjs')],
  ['fire truck teamwork rules', ['fire-truck-crew'], node('tools/fire-sim.mjs')],
  ['crosswalk rules', ['crosswalk-crew'], node('tools/crosswalk-sim.mjs')],
  ['crosswalk teamwork rules', ['crosswalk-crew'], node('tools/crosswalk-team-sim.mjs')],
  ['home run balance', ['home-run-crew'], node('tools/homerun-sim.mjs')],
  ['sew rules and balance', ['sew-many'], node('tools/sew-rules.mjs')],
  ['skewer balance', ['skewer-crew'], node('tools/skewer-sim.mjs')],
  ['fence always a way through', ['fence-hoppers'], node('tools/fence-fair.mjs')],
  ['fence riders and put-down phones', ['fence-hoppers'], node('tools/fence-sim.mjs', '2', 'easy')],
  // from here on: played in a browser, so not part of --quick
  ['skewer play-through', ['skewer-crew'], node('tools/skewer-smoke.mjs'), null, 1],
  ['skewer phones', ['skewer-crew'], node('tools/skewer-party.mjs'), null, 1],
  ['every game offline', ALWAYS, node('tools/offline-test.mjs'), null, 1],
  ['store apps', ALWAYS, ['bash', '-c', 'node play/sync.mjs && node play/tests/app.mjs && node play/tests/phones.mjs'], null, 1],
  ['sew by finger and remote', ['sew-many'], node('tools/sew-play.mjs'), null, 1],
  ['riff play-through', ['riff-pals'], node('tools/riff-smoke.mjs'), null, 1],
  ['house horde random input', ['house-horde'], node('tools/horde/fuzz.js'), fuzzOk, 1],
  ['house horde bots', ['house-horde'], node('tools/horde/camp.js', '[["B",1,0,1,"kid"],["A",2,1,1,"adult"],["S",1,0,1,"adult"]]', '6'), campOk, 1],
  ['house horde rush for a crew', ['house-horde'], node('tools/horde/rush.js'), null, 1],
  ['house horde big moments', ['house-horde'], node('tools/horde/moments.js'), null, 1],
  ['house horde phones, team', ['house-horde'], node('tools/horde/party.js', '1'), null, 1],
  ['house horde phones, split', ['house-horde'], node('tools/horde/party.js', '0'), null, 1],
  ['fire truck flashing', ['fire-truck-crew'], node('tools/fire-flash.mjs'), null, 1],
  ['crosswalk flashing', ['crosswalk-crew'], node('tools/crosswalk-flash.mjs'), null, 1],
  ['fire truck phones', ['fire-truck-crew'], node('tools/fire-party.mjs'), null, 1],
  ['sprout phones', ['sprout-swap'], node('tools/sprout-party.mjs'), null, 1],
  ['sprout remote and touch', ['sprout-swap'], node('tools/sprout-play.mjs'), null, 1],
  ['fence phones', ['fence-hoppers'], node('tools/fence-party.mjs'), null, 1],
  ['fence pairing', ['fence-hoppers'], node('tools/fence-link.mjs'), null, 1],
  ['fence pairing, relay', ['fence-hoppers'], node('tools/fence-link.mjs', 'relay'), null, 1],
  ['fence stutter and leaks', ['fence-hoppers'], node('tools/fence-hitch.mjs'), null, 1],
  ['fence six players', ['fence-hoppers'], node('tools/fence-soak.mjs', '6', '60'), out => { const c = /"avgCalls":(\d+)/.exec(out)?.[1]; return !c ? 'no drawing count' : +c > LIMITS.fenceDrawsSixPlayers ? `${c} draws a picture, limit ${LIMITS.fenceDrawsSixPlayers}` : ''; }, 1],
  ['fence random input', ['fence-hoppers'], node('tools/fence-chaos.mjs', '1', '150'), null, 1],
  ['riff phones', ['riff-pals'], node('tools/riff-party.mjs', 'crew', 'wifi', 'putDown'), null, 1],
  ['riff alone, and every screen', ['riff-pals'], node('tools/riff-party.mjs', 'alone', 'sizes'), null, 1],
  ['pairing by code and QR', PHONES, node('tools/pair-test.mjs', ...PHONES.filter(g => want.includes(g))), null, 1],
  ['words from the TV on phones', ['house-horde', ...PHONES], node('tools/phone-text-test.mjs'), null, 1],
  ['home run phones', ['home-run-crew'], node('tools/homerun-party.mjs'), null, 1],
  ['home run flashing', ['home-run-crew'], node('tools/homerun-flash.mjs'), null, 1],
  ['tinsel phones and casting', ['tinsel-time', 'house-horde'], node('tools/tinsel-party.mjs'), null, 1],
  ['casting from the Game Room', ['games', 'house-horde'], node('tools/cast-room.mjs'), null, 1],
  ['crosswalk phones', ['crosswalk-crew'], node('tools/crosswalk-party.mjs'), null, 1],
  ['leap street hop and relay', ['leap-street'], node('tools/leap-play.mjs'), null, 1],
  ['leap street one button', ['leap-street'], node('tools/calm/play.cjs'), null, 1],
  ['leap street flashing', ['leap-street'], node('tools/calm/check.cjs', 'still'), null, 1],
];
const jobs = TESTS.filter(([name, games, , , slow]) => games.some(g => want.includes(g)) && !(slow && flag('quick')) && !(name === 'screens' && want.every(w => w === 'play')));
if (flag('list')) { console.log(jobs.map(j => j[0]).join('\n')); process.exit(0); }

/** Builds the site as the publish step does. That stops if a page asks for a file that isn't there; then each game's download is weighed. */
async function sizes() {
  const site = fs.mkdtempSync(path.join(os.tmpdir(), 'site-'));
  try {
    for (const f of fs.readdirSync(REPO)) if (!/^(\..*|.*\.md|_site|play|tools|docs|node_modules)$/.test(f)) fs.cpSync(path.join(REPO, f), path.join(site, f), { recursive: true });
    const out = execFileSync('node', [path.join(REPO, 'tools/offline.mjs'), site], { encoding: 'utf8', stdio: 'pipe' }), bad = [];
    for (const [, g, mb] of out.matchAll(/^(\S+) +\d+ files, ([\d.]+) MB/gm)) { const most = LIMITS.megabytes[g]; if (!most) bad.push(`${g} has no size limit in tools/targets.json`); else if (+mb > most) bad.push(`${g} is ${mb} MB, limit ${most}`); }
    // index.html and clone.html are built outside this repo
    for (const f of fs.readdirSync(site, { recursive: true })) if (/\.(html|css)$/.test(f) && !['index.html', 'clone.html'].includes(f) && /\ddvh\b/.test(fs.readFileSync(path.join(site, f), 'utf8'))) bad.push(`${f} sizes itself with dvh, which can be too tall in an installed app: use height:100% and svh`);
    return [bad.length ? 1 : 0, out + bad.join('\n')];
  } catch (e) { return [1, String(e.stderr || e.message)]; } finally { fs.rmSync(site, { recursive: true, force: true }); }
}

// ---- run them ----
const TYPE = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', png: 'image/png', webp: 'image/webp', mp3: 'audio/mpeg', wav: 'audio/wav', woff2: 'font/woff2', glb: 'model/gltf-binary', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, s) => {
  let f = path.join(REPO, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html';
  if (!f.startsWith(REPO + path.sep) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'content-type': TYPE[f.split('.').pop()] || 'application/octet-stream' }); s.end(fs.readFileSync(f));
});
server.on('error', () => stop(`Port ${PORT} is in use. The tests need it, so stop the server you started there (often python3 -m http.server ${PORT}) and run this again.`));
await new Promise(r => server.listen(PORT, '127.0.0.1', r)); fs.mkdirSync(OUT, { recursive: true });
let globals = ''; try { globals = execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(); } catch { /* Playwright may be installed some other way */ }
const env = { ...process.env, OUT, NODE_PATH: [process.env.NODE_PATH, globals].filter(Boolean).join(path.delimiter) };

const once = cmd => typeof cmd === 'function' ? cmd() : new Promise(done => {
  let out = ''; const c = spawn(cmd[0], cmd.slice(1), { cwd: REPO, env, detached: true }), t = setTimeout(() => { out += '\nstopped after 15 minutes'; try { process.kill(-c.pid, 'SIGKILL'); } catch { /* already gone */ } }, 900000);
  c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; }); c.on('error', e => { clearTimeout(t); done([1, e.message]); }); c.on('close', code => { clearTimeout(t); done([code ?? 1, out]); });
});
/** Runs one test; why is empty when it passed. */
async function run([name, , cmd, judge], again = '') {
  const t = Date.now(), [code, out] = await once(cmd), file = path.join(OUT, name.replace(/\W+/g, '-') + again + '.txt'); fs.writeFileSync(file, out);
  const lines = out.trim().split('\n'), why = code ? lines.filter(l => /FAIL|Error|not |stopped/.test(l)).slice(0, 4).join('\n         ') || lines.at(-1) || `exit code ${code}` : judge ? judge(out) : '';
  return { name, why: why.slice(0, 900), secs: Math.round((Date.now() - t) / 1000), file, out };
}
const results = [], queue = jobs.slice(), skipped = [], began = Date.now();
if (!fs.existsSync(STORE)) { const i = queue.findIndex(j => j[0] === 'store apps'); if (i >= 0) { queue.splice(i, 1); skipped.push('store apps: they include Clunker Dash, so its repo has to be next to this one (../clunker-dash-tv)'); } }
const show = r => console.log(`${r.why ? 'FAIL    ' : r.second ? '2nd try ' : 'ok      '} ${r.name} (${r.secs} s)${r.why ? `\n         ${r.why}\n         all of it: ${r.file}` : ''}`);
console.log(`Checking ${want.join(', ')}: ${queue.length} tests\n`);
const failed = []; await Promise.all(Array.from({ length: LANES }, async () => { while (queue.length) { const j = queue.shift(), r = await run(j); if (r.why && typeof j[2] !== 'function') failed.push([j, r]); else { results.push(r); show(r); } } }));
for (const [j, first] of failed) { const r = await run(j, '-again'); r.second = !r.why; if (r.second) console.log(`         first try of ${r.name}: ${first.why}`); results.push(r); show(r); }
server.close(); server.closeAllConnections();

const numbers = results.find(r => r.name === 'screens')?.out.split('\nsmallest words')[1]; if (numbers) console.log('\nSmallest words' + numbers.trimEnd());
for (const s of skipped) console.log(`\nSKIPPED ${s}`);
const bad = results.filter(r => r.why).length, second = results.filter(r => r.second).length;
console.log(`\n${bad ? `${bad} of ${results.length} tests FAILED` : `All ${results.length} tests passed`}${second ? `, ${second} only on the second try` : ''}, in ${Math.round((Date.now() - began) / 60000 * 10) / 10} minutes.`);
console.log('Not checked: a real TV, phone, remote or Wi-Fi, frame rate, sound by ear, and whether it is fun.'); process.exit(bad ? 1 : 0);
