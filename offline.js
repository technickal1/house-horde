// Offline play for every game. Each game's sw.js names its game and loads this; tools/offline.mjs fills in FILES (every
// file the game needs, with a short hash of what is in it) when the site is published.
//
// - A game is saved whole or not at all, so it can never start offline with a file missing or with new and old files
//   mixed. Until a new version has arrived in full, the old one stays.
// - Files that didn't change are taken over from the last version, not downloaded again.
// - With internet, pages and scripts still come fresh. When the network is off, or there but not answering (weak Wi-Fi,
//   a car), the page and everything it asks for come from the saved copy.
// - Every game on this address shares one store. A worker removes only its own old copies, and refills its own copy if
//   something else emptied it.
/* global GAME, OLD, STAMP, FILES */
if (FILES) {
  const NAME = GAME + '@' + STAMP, HOME = new URL('./', location.href), PAGE_MS = 3000, FILE_MS = 6000;
  const at = f => new URL(f, HOME).href.split(/[?#]/)[0], WANT = new Map(Object.entries(FILES).map(([f, h]) => [at(f), h]));
  const keyOf = url => { const u = url.split(/[?#]/)[0]; return u.endsWith('/') ? u + 'index.html' : u; };
  const mine = k => k.startsWith(GAME + '@') || new RegExp('^' + OLD + '-(dev$|\\d)').test(k);
  const hashOf = async buf => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', buf)).slice(0, 6), b => b.toString(16).padStart(2, '0')).join('');

  async function bring(cache, url, hash, before) {
    for (const c of before) { const r = await c.match(url); if (r && r.headers.get('x-hash') === hash) return cache.put(url, r); }
    const load = async u => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status + ' ' + u); return [r, await r.arrayBuffer()]; };
    let [r, buf] = await load(url);
    // the server can hand out the version before this one for a few minutes: ask past its store
    if (await hashOf(buf) !== hash) [r, buf] = await load(url + '?v=' + hash);
    return cache.put(url, new Response(buf, { headers: { 'Content-Type': r.headers.get('Content-Type') || 'application/octet-stream', 'x-hash': hash } }));
  }
  let filling = null;
  const fill = () => filling || (filling = (async () => {
    const cache = await caches.open(NAME), have = new Set((await cache.keys()).map(r => r.url)), todo = [...WANT].filter(([u]) => !have.has(u));
    if (!todo.length) return;
    const before = await Promise.all((await caches.keys()).filter(k => k !== NAME && k.startsWith(GAME + '@')).map(k => caches.open(k)));
    let bad = null; // one file failing doesn't stop the rest: what arrived is kept for the next try
    await Promise.all(Array.from({ length: 5 }, async () => { for (let t; (t = todo.shift());) try { await bring(cache, t[0], t[1], before); } catch (e) { bad = e; } }));
    if (bad) throw bad;
  })().finally(() => { filling = null; }));

  self.addEventListener('install', e => e.waitUntil(fill().then(() => self.skipWaiting())));
  self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => mine(k) && k !== NAME).map(k => caches.delete(k)))).then(() => self.clients.claim())));
  self.addEventListener('message', e => { if (e.data === 'fill') e.waitUntil(fill().catch(() => {})); });

  // Sound files are asked for in pieces (always on Safari): cut them from the saved whole.
  async function part(res, range) {
    const m = /bytes=(\d*)-(\d*)/.exec(range), buf = await res.arrayBuffer(), n = buf.byteLength; if (!m || (!m[1] && !m[2])) return new Response(buf, { headers: res.headers });
    const a = m[1] ? +m[1] : Math.max(0, n - +m[2]), b = m[1] && m[2] ? Math.min(+m[2], n - 1) : n - 1;
    if (a >= n) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${n}` } });
    return new Response(buf.slice(a, b + 1), { status: 206, statusText: 'Partial Content', headers: { 'Content-Type': res.headers.get('Content-Type'), 'Content-Range': `bytes ${a}-${b}/${n}`, 'Content-Length': String(b - a + 1), 'Accept-Ranges': 'bytes' } });
  }
  const saved = async url => (await caches.open(NAME)).match(url);
  const offlinePages = new Set(); // pages that started from the saved copy: all their files do too, so they fit together

  self.addEventListener('fetch', e => {
    const req = e.request, url = keyOf(req.url), page = req.mode === 'navigate'; if (req.method !== 'GET' || !WANT.has(url)) return;
    const who = page ? e.resultingClientId : e.clientId, range = req.headers.get('range');
    e.respondWith((async () => {
      const keep = await saved(url);
      if (!keep) return fetch(req);
      if (/\.(mp3|wav|woff2)$/.test(url)) return range ? part(keep, range) : keep;
      const use = () => { if (who) offlinePages.add(who); return keep; };
      if (navigator.onLine === false || offlinePages.has(who)) return use();
      let timer; const slow = new Promise(ok => { timer = setTimeout(ok, page ? PAGE_MS : FILE_MS); });
      try { const r = await Promise.race([fetch(page ? req.url : req, { cache: 'no-cache' }), slow]); return r && r.ok ? r : use(); } catch { return use(); } finally { clearTimeout(timer); }
    })());
    if (page) e.waitUntil(fill().catch(() => {})); // something may have emptied the store since last time
  });
}
