// Where do people get stuck? Many bot campaigns per kind of crew, then for each level: first tries lost, all losses, how often a
// helper saved the house, the lowest the house got (average) and the seconds a first try took. A level that loses again and again is a wall.
// node tools/horde/walls.js '[["B",2,1,1,"kid"]]' 5 15  = mode, players, teamwork, skill 0-2, adult|kid; then campaigns; then levels.
// ROOT=another copy of the repo compares versions, TUNE='DIFF[1].th=.2' tries a number, W=2 uses two browsers' worth of the computer.
const L=require('./lib');(async()=>{const {s,port}=await L.serve(),b=await L.chromium.launch();const CF=JSON.parse(process.argv[2]),REP=+process.argv[3]||5,MAX=+process.argv[4]||15;const J=[];for(let r=0;r<REP;r++)for(const c of CF)J.push(c);const R={};const W=+process.env.W||4;
await Promise.all(Array.from({length:W},async()=>{const p=await L.open(b,port,{stop:1});while(J.length){const c=J.shift(),[m,pl,tm,df,sk]=c;
 const r=await p.evaluate(([m,pl,tm,df,sk,MAX,TJ])=>ev(`(()=>{${TJ};draw=()=>{};mode='${m}';team=${!!tm};players=${pl};tv=true;diff=${df};wipe();const out=[];let lv=1,n=0;const H=${JSON.stringify({adult:[.5,14,2],kid:[1.1,34,5]}[sk])};
 while(lv<=${MAX}&&n++<40){start(lv);const st=[];let t=0,mn=100;const dt=1/30;for(const S of G)S.auto=false;
  while(t<240&&!over){for(const S of G){if(S.out)continue;const q=st[S.i]||(st[S.i]={t:0,x:0,b:0});if((q.t-=dt)<=0){q.t=H[0]*(.6+Math.random()*.8);const o=S.bot;S.bot=true;q.x=clamp(aim(S)+(Math.random()+Math.random()-1)*H[1]*RW/100,-lim,lim);S.bot=o}
     const h=held[S.i],d=q.x-S.lx;h.l=d<-5?1:0;h.r=d>5?1:0;if(S.charge>=100){q.b+=dt;if(q.b>H[2]){q.b=0;champ(S)}}mn=Math.min(mn,S.home)}
   tick(dt);t+=dt}
  const w=G.some(S=>S.won);out.push([lv,w?1:0,Math.round(t),Math.max(0,mn),G[0].saved?1:0]);for(const S of G){spend(S);prog.coins[S.i]=S.coins}if(w)lv++}
 return out})()`),[m,pl,tm,df,sk,MAX,process.env.TUNE||'']);
 const k=[m,pl+'p',tm?'team':'split',['easy','normal','hard'][df],sk].join(' ');(R[k]=R[k]||[]).push(r);if(p.errs.length)console.log('ERR',p.errs.slice(0,2))}}));
for(const k in R){const lv={};for(const c of R[k]){const seen={};for(const [l,w,t,m,sv] of c){const q=lv[l]=lv[l]||{f:0,l:0,h:0,n:0,s:0,t:0};if(!seen[l]){seen[l]=1;q.f+=!w;q.h+=m;q.n++;q.t+=t}q.l+=!w;q.s+=sv}}
 console.log(k+'\n  '+Object.entries(lv).map(([l,q])=>l+':'+(q.l?' FIRST'+q.f+'/'+q.n+' loss'+q.l:'')+(q.s?' save'+q.s:'')+' h'+Math.round(q.h/q.n)+' '+Math.round(q.t/q.n)+'s').join(' | '))}
await b.close();s.close()})();
