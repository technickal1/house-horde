// Fence Hoppers offline support. Newest copy when online, saved copy when offline.
// The publish workflow stamps VERSION on every push to main.
const VERSION='fh-dev',CORE=['./','index.html','start.html','controller.html','game.js','run.js','cast.js','blocks-view.js','art.js','kit.js','glb.js','blocks.js','paper/view.js','paper/yard.js','paper/doll.js','paper/gl.js','paper/sheets.js','audio.js','music.mp3','link.js','qr.js','three.module.min.js','manifest.webmanifest','fonts/grandstander.woff2','fonts/fredoka-numbers.woff2',...['moves','biscuit','pogo','maple','nugget','pockets','thistle','puddles','clover','mochi','rumble','twinkle'].map(n=>`models/${n}.glb`),'icons/faces.webp','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>Promise.all(CORE.map(f=>c.add(new Request(f,{cache:'no-cache'})).catch(()=>{})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('fh-')&&n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==location.origin)return;
  // always ask the server whether a file has changed: right after an update, a new page must never run with an old script
  e.respondWith((req.mode==='navigate'?fetch(req.url,{cache:'no-cache',credentials:'same-origin'}):fetch(req,{cache:'no-cache'})).then(r=>{if(r.ok){const copy=r.clone();caches.open(VERSION).then(c=>c.put(req,copy)).catch(()=>{})}return r})
    .catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||(req.mode==='navigate'?caches.match('index.html'):Response.error()))))});
