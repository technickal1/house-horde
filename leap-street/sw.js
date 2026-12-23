// Leap Street offline support. Newest copy when online, saved copy when offline.
// The publish workflow stamps VERSION on every push to main.
const VERSION='ls-dev',CORE=['./','index.html','game.js','shapes.js','models.js','one/','one/index.html','one/game.js','three.module.min.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','sfx/train.mp3','sfx/whistle.mp3','sfx/horn1.mp3','sfx/horn2.mp3','sfx/horn3.mp3','sfx/road.mp3'];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>Promise.all(CORE.map(f=>c.add(f).catch(()=>{})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('ls-')&&n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(req).then(r=>{if(r.ok){const copy=r.clone();caches.open(VERSION).then(c=>c.put(req,copy)).catch(()=>{})}return r})
    .catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||(req.mode==='navigate'?caches.match(u.pathname.includes('/one/')?'one/index.html':'index.html'):Response.error()))))});
