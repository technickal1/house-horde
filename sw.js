// House Horde offline support. Bump VERSION whenever the files change so installed copies update.
const VERSION='hh-3.50',LINK=['start.html','controller.html','link.js','cast.js','qr.js'],CORE=['./','index.html','clone.html','stew.html','house-horde.html','music.mp3','fonts/baloo2.woff2','fonts/grandstander.woff2','fonts/fredoka-numbers.woff2','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png','icons/apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(CORE).then(()=>Promise.all(['boss.mp3','boss2.mp3','boss3.mp3','three.min.js','paper.js','icons/button.png'].concat(LINK).map(f=>c.add(f).catch(()=>{}))))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
const put=(req,res)=>{if(res&&(res.ok||res.type==='opaque')){const copy=res.clone();caches.open(VERSION).then(c=>c.put(req,copy)).catch(()=>{})}return res};
// Safari asks for sound files in byte ranges; answer those from the cached whole file
async function ranged(req){const hit=await caches.match(req.url);if(!hit)return fetch(req);
  const buf=await hit.arrayBuffer(),m=/bytes=(\d*)-(\d*)/.exec(req.headers.get('range'))||[];
  let a=m[1]?+m[1]:0,b=m[2]?+m[2]:buf.byteLength-1;if(!m[1]&&m[2]){a=Math.max(0,buf.byteLength-+m[2]);b=buf.byteLength-1}b=Math.min(b,buf.byteLength-1);
  return new Response(buf.slice(a,b+1),{status:206,statusText:'Partial Content',headers:{'Content-Type':hit.headers.get('Content-Type')||'audio/mpeg','Content-Range':`bytes ${a}-${b}/${buf.byteLength}`,'Content-Length':String(b-a+1),'Accept-Ranges':'bytes'}})}
self.addEventListener('fetch',e=>{const req=e.request,u=new URL(req.url);if(req.method!=='GET')return;
  if(u.origin!==location.origin)return;
  if(req.headers.has('range'))return e.respondWith(ranged(req));
  // pages: newest copy when online, saved copy when offline. Everything else: saved copy first.
  if(req.mode==='navigate')return e.respondWith(fetch(req).then(r=>put(req,r)).catch(()=>caches.match(req,{ignoreSearch:true}).then(r=>r||caches.match('index.html'))));
  e.respondWith(caches.match(req).then(r=>r||fetch(req).then(r=>put(req,r))))});
