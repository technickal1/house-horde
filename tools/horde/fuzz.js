// 50 seconds of random remote, phone and menu input in four setups; prints any broken state or error. node tools/horde/fuzz.js
const L=require('./lib');(async()=>{const {s,port}=await L.serve(),b=await L.chromium.launch();
await Promise.all([0,1,2,3].map(async w=>{const touch=w===3;const p=await L.open(b,port,{stop:1,touch,vp:touch?{width:390,height:844}:undefined,hash:touch?'':'#tv',ls:{'hh-team':w%2?'1':'0','hh-players':String([1,4,2,1][w])}});
 const end=Date.now()+50000;let seen={},n=0;while(Date.now()<end){const r=await p.evaluate(()=>ev(`(()=>{const R=Math.random,ks=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter','Enter'];if(!window.__p){window.__p=1;const oc=change;change=(k,d)=>k==='gfx'?0:oc(k,d);const oa=alt;alt=a=>a==='ctl'?0:oa(a)}const log=window.__log||(window.__log=[]);const bad=[];
  for(let i=0;i<400;i++){const a=R();let act;if(clone&&cur==='start'){clone=false;startCard()}if(touch&&cur==='start'&&!rows().length){$('goBtn').click()}
   if(a<.72){const k=ks[R()*6|0],pl=1+(R()*Math.max(1,G.length)|0);act=pl+k;onRemoteKey(pl,k,true);if(R()<.9)onRemoteKey(pl,k,false)}
   else if(a<.80){const pl=1+(R()*6|0);act='aim'+pl;onRemoteAim(pl,R()*2-1)}
   else if(a<.83){const pl=1+(R()*6|0);act='join'+pl;hhJoin(pl)}
   else if(a<.86){const pl=1+(R()*6|0);act='phone'+pl;hhPhone(pl,R()<.5)}
   else if(a<.89){act='menu';hhMenu(1+(R()*6|0))}
   else if(a<.92){act='pick';hhPick(1+(R()*6|0),[0,1,2,'go'][R()*4|0])}
   else if(a<.93){act='players';hhPlayers(1+(R()*6|0))}
   else if(a<.94){act='sit';hhSit(R()*6|0,R()*6|0)}
   else if(a<.95){act='setm';hhSetMember(R()*6|0,{color:PAL0[R()*9|0],pattern:R()*6|0,helper:{kind:HK[R()*HK.length|0]}})}
   else if(a<.96){act='esc';dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))}
   else if(a<.965&&G[0]&&!demo&&!over){act='kill';G[R()*G.length|0].home=0}
   else if(a<.975&&G[0]&&!demo&&!over){act='win';const S=G[R()*G.length|0];if(S.boss&&S.boss.boss)S.boss.hp=1;else if(S.boss)S.boss.hp=1}
   else if(a<.98){act='click';const b=[...document.querySelectorAll('#card button')];if(b.length){const q=b[R()*b.length|0];if(!/controller|graphics/i.test(q.textContent)&&!['ctl','gfx'].includes(q.dataset.a||q.dataset.k))q.click()}}
   else act='t';
   log.push(act+'>'+cur+(demo?'d':'')+(over?'o':''));if(log.length>14)log.shift();
   const st=R()<.1?60:3;for(let j=0;j<st;j++)if(!paused())tick(1/30);if(R()<.15)draw();hud();
   const o=$('over').hidden,F2=[];if(over&&o&&!demo)F2.push('over-hidden');if(demo&&o)F2.push('demo-hidden');if(!o&&!cur)F2.push('open-nocur');if(G.length!==views.length&&!teamOn)F2.push('views '+G.length+'/'+views.length);
   if(teamOn!==(team&&tv&&G.length>1)&&!demo)F2.push('teamflag '+teamOn+team+G.length);if(new Set(G.map(S=>S.m)).size<G.length)F2.push('dup member');if(G.length>4&&!teamOn)F2.push('split>4');
   if(new Set(fam.members.map(m=>m.c)).size<6)F2.push('dup colour');if(prog.coins.some(c=>!(c>=0)))F2.push('coins '+prog.coins);
   for(const f of F2)bad.push(f+' :: '+log.join(' '))}
  return bad.slice(0,30)})()`)).catch(e=>['EVAL '+e.message.slice(0,400)]);n+=400;for(const x of r){const k=x.split(' :: ')[0];if(!seen[k]){seen[k]=1;console.log('w'+w,x)}}if(r[0]&&r[0].startsWith('EVAL')){break}}
 console.log('w'+w,'steps',n,'errs',[...new Set(p.errs)].slice(0,6))}));await b.close();s.close()})();
