// Test helper for House Horde: serves the repo and opens the game with window.ev(code), which runs code inside the game's own scope.
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path');
const ROOT=process.env.ROOT||path.join(__dirname,'../..'),MT={'.js':'text/javascript','.html':'text/html','.css':'text/css','.mp3':'audio/mpeg','.png':'image/png','.woff2':'font/woff2'};
exports.serve=()=>new Promise(r=>{const s=http.createServer((q,a)=>{let p=decodeURIComponent(q.url.split('?')[0]);if(p.endsWith('/'))p+='index.html';const f=path.join(ROOT,p);if(!fs.existsSync(f)){a.writeHead(404);return a.end()}
 let b=fs.readFileSync(f);if(p==='/index.html'){b=b.toString();const k=b.indexOf('\n}\n</script>');b=b.slice(0,k)+'\nwindow.ev=s=>eval(s);'+(process.env.HOOK||'')+b.slice(k)}
 a.writeHead(200,{'content-type':MT[path.extname(f)]||'application/octet-stream'});a.end(b)}).listen(0,()=>r({s,port:s.address().port}))});
exports.open=async(b,port,o={})=>{const c=await b.newContext({viewport:o.vp||{width:1280,height:720},deviceScaleFactor:o.dsf||1,hasTouch:!!o.touch,isMobile:!!o.touch,serviceWorkers:'block'});const p=await c.newPage();p.errs=[];p.on('pageerror',e=>p.errs.push('PE '+e.message+' '+(e.stack||'').split('\n')[1]));p.on('console',m=>{if(m.type()==='error')p.errs.push('CE '+m.text().slice(0,300))});
 await p.addInitScript(ls=>{for(const k in ls)localStorage.setItem(k,ls[k])},Object.assign({'hh-gfx-paper':'1','hh-gfx':o.gfx||'classic'},o.ls||{}));
 if(o.stop)await p.addInitScript(()=>{window.requestAnimationFrame=()=>0});
 await p.goto(`http://localhost:${port}/index.html?play${o.q||''}${o.hash??'#tv'}`);await p.waitForFunction(()=>window.ev);await p.waitForTimeout(o.wait||500);return p};
exports.chromium=chromium;
