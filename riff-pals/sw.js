// Riff Pals offline support. Newest copy when online, saved copy when offline. Songs are cached the first time they play.
// The publish workflow stamps VERSION on every push to main.
const VERSION='rp-dev',CORE=['./','index.html','chart.js','audio.js','art.js','game.js','../fonts/grandstander.woff2','../fonts/fredoka-numbers.woff2','../fonts/baloo2.woff2','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>Promise.all(CORE.map(f=>c.add(f).catch(()=>{})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('rp-')&&n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==location.origin)return;
  e.respondWith(fetch(req).then(r=>{if(r.ok){const copy=r.clone();caches.open(VERSION).then(c=>c.put(req,copy)).catch(()=>{})}return r})
    .catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||(req.mode==='navigate'?caches.match('index.html'):Response.error()))))});
