// Does a crew meet the two-sided rush? Bots play Teamwork levels in every style and size; prints rushes per level, how many
// were stopped on both sides, and wins. Fails when a level brings none. node tools/horde/rush.js [levels each, 5]
const L=require('./lib');(async()=>{const N=+process.argv[2]||5,{s,port}=await L.serve(),b=await L.chromium.launch();let bad=0;
await Promise.all(['A','B','S'].map(async mode=>{const p=await L.open(b,port,{stop:1});for(const [n,d,from] of [[2,1,1],[4,1,4],[6,2,2]]){
 const r=await p.evaluate(([mode,n,d,from,N])=>ev(`(()=>{draw=()=>{};mode='${mode}';team=true;tv=true;players=${n};diff=${d};prog.up=noUp();prog.coins=[0,0,0,0,0,0];const out=[];
  for(let k=0;k<${N};k++){start(${from}+k);const st=[];let t=0,rushes=0,safe=0,was=null;for(const S of G)S.auto=false;
   while(t<300&&!over){for(const S of G){const h=held[S.i],q=st[S.i]||(st[S.i]={t:0,x:0});
      if((q.t-=1/30)<=0){q.t=.4+Math.random()*.5;const o=S.bot;S.bot=true;q.x=clamp(aim(S)+(Math.random()+Math.random()-1)*20*RW/100,-lim,lim);S.bot=o}
      h.l=q.x-S.lx<-5?1:0;h.r=q.x-S.lx>5?1:0;if(S.charge>=100)champ(S)}
    tick(1/30);t+=1/30;const R=G[0].rush;if(R&&R!==was){rushes++;if(!(G[0].say&&G[0].say.t>2))throw new Error('a rush without its message')}if(was&&!R&&!was.hit)safe++;was=R}
   out.push({level:${from}+k,rushes,safe,won:G.some(S=>S.won)});for(const S of G){spend(S);prog.coins[S.i]=S.coins}}return out})()`),[mode,n,d,from,N]);
 console.log(mode,n+' players',['Easy','Normal','Hard'][d]||d,r.map(x=>x.level+(x.won?'W':'L')+' '+x.safe+'/'+x.rushes).join(', '));for(const x of r)if(!x.rushes&&x.won){bad++;console.log('NO RUSH',mode,n,x.level)}}
 for(const e of new Set(p.errs)){bad++;console.log('ERR',e)}}));
await b.close();s.close();process.exitCode=bad?1:0})();
