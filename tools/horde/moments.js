// The big moments of a level, each checked once: every boss's trick, the helper's rescue, the head start after a loss, the badges,
// the shop's short wait for a quiet seat, and the map's numbers. node tools/horde/moments.js
const L=require('./lib');(async()=>{const {s,port}=await L.serve(),b=await L.chromium.launch();let bad=0;const p=await L.open(b,port,{stop:1});
const check=(ok,m)=>{console.log((ok?'ok   ':'FAIL ')+m);if(!ok)bad=1};
await p.evaluate(()=>ev(`draw=()=>{};window.go=(m,n,lv)=>{mode=m;tv=true;team=n>1;players=n;diff=1;prog.up=[0,1,2,3,4,5].map(()=>({c:3,b:3,m:2}));prog.coins=[900,900,900,900,900,900];start(lv);for(const S of G)S.auto=false};
window.run=(until,max=9e3)=>{for(let k=0;k<max;k++){if(until())return true;for(const S of G){const o=S.bot;S.bot=true;S.lx=clamp(aim(S),-lim,lim);S.bot=o}tick(1/30)}return false}`));
const ev=c=>p.evaluate(c=>ev(c),c);
for(const [lv,name,times] of [[1,'Queen',1],[4,'Meatball',2],[7,'King',1]])for(const m of ['A','B','S']){
 const r=await ev(`(()=>{go('${m}',2,${lv});let last=0,said=0,more=0;run(()=>{const W=G[0],b=W.boss;W.home=100;if(b&&b.boss&&(b.tk|0)>last){last=b.tk;if(TRICKT.includes(W.say&&W.say.txt))said++;if(b.hold>0)more++}return over});return{last,said,more}})()`);
 check(r.last===times&&r.said===times&&r.more===times,`${name}'s trick in ${m}: ${r.last} of ${times}, announced`)}
let r=await ev(`(()=>{go('B',3,5);run(()=>G[0].t>12);for(const S of G)S.charge=0;G[2].charge=100;G[0].home=0;tick(1/30);const a={home:G[0].home,out:G[0].out,charge:G[2].charge,s:G[2].n.s};for(const S of G)S.charge=100;G[0].home=0;tick(1/30);return{a,out:G[0].out,over,badge:G.map(S=>S.badge&&S.badge[1])}})()`);
check(r.a.home===25&&!r.a.out&&r.a.charge<5&&r.a.s===1,'a charged helper saves the house '+JSON.stringify(r.a));check(r.out&&r.over,'but only once a level');
check(r.badge.every(Boolean)&&new Set(r.badge).size===3&&r.badge[2]==='House saver','three different badges '+r.badge);
r=await ev(`(()=>{const out=[],txt=$('card').textContent;for(let i=0;i<4;i++){start(5);out.push([G[0].help,G[1].charge,+TOUGH(G[0]).toFixed(2)]);G[0].home=0;for(const S of G)S.charge=0;tick(1/30)}start(5);G[0].boss.hp=0;G[0].won=true;for(let k=0;k<200&&!over;k++)tick(1/30);start(5);out.push([G[0].help]);return{out,txt}})()`);
check(r.out.slice(0,3).map(x=>x[0]).join()==='1,2,3'&&r.out[3][0]===3&&r.out[0][1]===34&&r.out[2][2]<r.out[0][2]&&r.out[4][0]===0,'help grows with each loss, stops at three, and ends with a win '+JSON.stringify(r.out));
check(/% (left|of the way)/.test(r.txt)&&/head start/.test(r.txt),'the end card says how close it was');
// a seat that never touched the shop doesn't hold the others; one that did keeps its time
const wait=async touchIt=>{await ev(`(()=>{go('B',2,3);G[0].home=0;for(const S of G)S.charge=0;tick(1/30);popAt=-1e9;onRemoteKey(1,'ArrowDown',true);onRemoteKey(1,'ArrowDown',false);onRemoteKey(1,'Enter',true);onRemoteKey(1,'Enter',false);${touchIt?"onRemoteKey(2,'ArrowRight',true);onRemoteKey(2,'ArrowRight',false);":''}})()`);await p.waitForTimeout(6500);return ev('({cur,shopT})')};
r=await wait(false);check(r.shopT<=4,'a quiet seat: the shop moves on soon '+JSON.stringify(r));r=await wait(true);check(r.shopT>=7,'somebody choosing keeps the whole clock '+JSON.stringify(r));
r=await ev(`(()=>{go('B',6,13);G[0].won=true;for(let k=0;k<200&&!over;k++)tick(1/30);return{cur,n:[...document.querySelectorAll('.wl')].map(e=>e.textContent).join(),h:$('card').querySelector('h2').textContent}})()`);
check(r.cur==='map'&&r.n==='10,11,12,13,14,15,16,17,18'&&/Level 13/.test(r.h),'the map uses the level numbers '+r.h+' '+r.n);
for(const e of new Set(p.errs)){bad=1;console.log('ERR',e)}await b.close();s.close();process.exitCode=bad})();
