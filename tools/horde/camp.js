// People-like campaigns (adult, kid, idle, sweep). node tools/horde/camp.js '[["B",1,0,1,"kid"]]' 14  = mode, players, teamwork, skill 0-2, who; then rounds.
// Each round prints level, W or L, seconds and the lowest house health.
// people-like campaigns: skill 'adult' re-aims every .5 s with error, 'kid' every 1.1 s with a big error; upgrades bought by the game's own spend()
const L=require('./lib');(async()=>{const {s,port}=await L.serve(),b=await L.chromium.launch();const RUNS=JSON.parse(process.argv[2]);const N=+process.argv[3]||14;let q=RUNS.slice();
await Promise.all([0,1,2,3].map(async()=>{const p=await L.open(b,port,{stop:1});while(q.length){const [m,pl,tm,df,sk]=q.shift();
 const r=await p.evaluate(([m,pl,tm,df,sk,N])=>ev(`(()=>{draw=()=>{};mode='${m}';team=${!!tm};players=${pl};tv=true;diff=${df};prog.up=noUp();prog.coins=[0,0,0,0,0,0];prog.lv={A:1,B:1,S:1};const out=[];let lv=1;const H=${JSON.stringify({adult:[.5,14,2],kid:[1.1,34,5],idle:[1,0,1e9,1],sweep:[1,0,4,2]}[sk])};
 for(let r=0;r<${N};r++){start(lv);const st=[];let t=0,wt=null;const dt=1/30,min=G.map(()=>100);let pk=0;for(const S of G){S.auto=false}
  while(t<300&&!over){for(const S of G){if(S.out){if(S.pick&&S.pick.t<12){spend(S);relane(S);G[S.i].auto=false;pk++}continue}const q=st[S.i]||(st[S.i]={t:0,x:0,b:0});if(H[3]){q.x=H[3]===1?0:Math.sin(t*.7+S.i)*lim*.8}else if((q.t-=dt)<=0){q.t=H[0]*(.6+Math.random()*.8);const o=S.bot;S.bot=true;q.x=clamp(aim(S)+(Math.random()+Math.random()-1)*H[1]*RW/100,-lim,lim);S.bot=o}
     const h=held[S.i],d=q.x-S.lx;h.l=d<-5?1:0;h.r=d>5?1:0;if(S.charge>=100){q.b+=dt;if(q.b>H[2]){q.b=0;champ(S)}}min[S.i]=Math.min(min[S.i],S.home)}
   tick(dt);t+=dt}
  const w=G.some(S=>S.won);out.push(lv+(w?'W':t>=300?'STALL':'L')+Math.round(t)+'s/h'+Math.min(...min)+(pk?'/redo'+pk:''));for(const S of G){spend(S);prog.coins[S.i]=S.coins}if(w)lv++}
 return out.join(' ')+' | up '+JSON.stringify(prog.up[0])+' left '+prog.coins[0]})()`),[m,pl,tm,df,sk,N]);
 console.log(m,pl+'p',tm?'team':'split',['easy','normal','hard'][df],sk,'\n   ',r)}
 if(p.errs.length)console.log('ERR',[...new Set(p.errs)].slice(0,8))}));await b.close();s.close()})();
