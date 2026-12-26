// Crazy Throw Duell · unabhängige, host-autorisierte Spielsimulation.
export const VERSION='0.7.0';
export const COUNTDOWN=3, CAPITAL=30, SHOP=null, BATTLE=120, G=9.81, PHYSICS_RATE=1.5;
export const QUICK_AIM_DEFAULTS=Object.freeze({angle:45,power:55});
export const QUICK_WIND_MIN=8, QUICK_WIND_MAX=12, QUICK_WIND_STRENGTH=5;
export const BODY_HALF_WIDTH=2.25, BODY_HEIGHT=4.1;
export const MIN_CAPITAL=320; // Visible top-up; 40 old shop points × 8.
export const ITEMS = [
 {id:'cotton',e:'⚪',name:'Wattebausch',kind:'throw',cost:8,damage:5,cd:1,speed:30,wind:1.75,desc:'Leicht und windanfällig'},
 {id:'tomato',e:'🍅',name:'Tomate',kind:'throw',cost:24,damage:10,cd:3,speed:31,wind:1,desc:'Schnell nachgeladen'},
 {id:'banana',e:'🍌',name:'Banane',kind:'throw',cost:32,damage:15,cd:4,speed:31,wind:1.1,desc:'Bremst den Gegner 2 s'},
 {id:'sock',e:'🧦',name:'Stinkesocke',kind:'throw',cost:40,damage:20,cd:5,speed:30,wind:1.4,desc:'Bis +4 LP Folgeschaden'},
 {id:'boomerang',e:'🪃',name:'Bumerang',kind:'throw',cost:48,damage:20,cd:5,speed:32,wind:.8,desc:'Fliegt weit und stabil'},
 {id:'coconut',e:'🥥',name:'Kokosnuss',kind:'throw',cost:64,damage:30,cd:7,speed:30,wind:.55,desc:'Schwer und präzise'},
 {id:'brick',e:'🧱',name:'Ziegelstein',kind:'throw',cost:80,damage:35,cd:8,speed:29,wind:.35,desc:'50 % extra Schildschaden',shieldMult:1.5},
 {id:'bees',e:'🐝',name:'Bienenglas',kind:'throw',cost:96,damage:25,cd:8,speed:30,wind:.85,desc:'Bis +8 LP Folgeschaden'},
 {id:'cats',e:'🐈',name:'Beutel Katzen',kind:'throw',cost:144,damage:45,cd:12,speed:29,wind:.7,desc:'Chaotischer Volltreffer'},
 {id:'box',e:'📦',name:'Pappkarton',kind:'shield',cost:32,hp:15,height:3.3,desc:'Günstiger Schutz'},
 {id:'lid',e:'🗑️',name:'Mülltonnendeckel',kind:'shield',cost:56,hp:30,height:4,desc:'Kompakter Standard'},
 {id:'wood',e:'🛡️',name:'Holzschild',kind:'shield',cost:80,hp:45,height:4.6,desc:'Stabiler Schutz'},
 {id:'tire',e:'🛞',name:'Gummireifen',kind:'shield',cost:120,hp:60,height:4.4,desc:'Hohe Haltbarkeit'},
 {id:'wall',e:'🧱',name:'Ziegelmauer',kind:'shield',cost:160,hp:80,height:6,desc:'Starker, überwerfbarer Schutz'},
 {id:'aim',e:'🔭',name:'Zielhilfe',kind:'special',cost:48,desc:'Zeigt die exakte Flugkurve für den nächsten Wurf'},
 {id:'repair',e:'🔧',name:'Reparatur',kind:'special',cost:48,desc:'Repariert bis zu 25 Schild-HP'}
];
export const FALLBACK={id:'emergency',e:'⚪',name:'Notfall-Wattebausch',kind:'throw',cost:0,damage:2,cd:8,speed:30,wind:1.75,desc:'Kostenlos, nur bei leerem Wurfinventar'};
// The standard practice shot is always available, unlimited and has no gameplay cooldown.
export const PRACTICE={id:'practice',e:'⚪',name:'Test-Wattebausch',kind:'throw',cost:0,damage:0,cd:0,speed:30,wind:1.75,desc:'Kostenloser Testwurf ohne Schaden und ohne Nachladezeit'};
// Quick duel has its own unbounded 5-LP cotton weapon; no shopping or defense.
export const QUICK_COTTON={id:'quick-cotton',e:'⚪',name:'Wattebausch',kind:'throw',cost:0,damage:5,cd:1,speed:30,wind:1.75,desc:'Unbegrenzt im Schnellduell · bis 5 LP · 1 s Nachladezeit'};
export const BY_ID=Object.fromEntries([...ITEMS,FALLBACK,PRACTICE,QUICK_COTTON].map(i=>[i.id,i]));
export const THROWS=ITEMS.filter(i=>i.kind==='throw');
export const SHIELDS=ITEMS.filter(i=>i.kind==='shield');
export const SPECIALS=ITEMS.filter(i=>i.kind==='special');
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const rng=(a,b)=>a+Math.floor(Math.random()*(b-a+1));
const int=(n)=>Number.isInteger(n);
function player(profile) {
 return {name:String(profile.name||'Spieler').slice(0,20),avatar:clamp(Math.trunc(Number(profile.avatar)||0),0,14),lp:100,money:0,capitalLedger:null,inv:{},purchased:{},score:0,clicked:[],ready:false,shield:null,cooldown:0,slow:0,dots:[],aim:false,hits:0,throws:0,damage:0};
}
export function newMatch(profiles,opts={}) {
 const s={ruleset:opts.ruleset==='quick'?'quick':'classic',phase:'briefing',phaseId:0,left:null,round:0,players:profiles.map(player),dist:0,wind:0,windNext:null,grid:[],gridId:0,projectiles:[],events:[],nextId:1,time:0,paused:false,winner:null,bot:!!opts.bot,botAt:0,settling:false,phaseTime:0};
 phase(s,'briefing',null);return s;
}
function event(s,label,kind,x=null,y=null,seat=null) {
 s.events.push({id:s.nextId++,time:s.time,label,kind,x,y,seat});s.events=s.events.slice(-24);
}
function phase(s,name,time){
 s.phase=name;s.phaseId++;s.left=time;s.phaseTime=0;s.settling=false;
}
function newGrid(s) {
 s.gridId++;s.grid=Array.from({length:60},()=>rng(-15,20));
 s.players.forEach(p=>p.clicked=[]);
}
function countdown(s){
 phase(s,'countdown',COUNTDOWN);s.grid=[];
 s.players.forEach(p=>{p.ready=false;p.clicked=[]});
}
function capital(s){
 phase(s,'capital',CAPITAL);
 s.players.forEach(p=>{p.score=0;p.ready=false;p.clicked=[]});
 newGrid(s);
}
// The numbers game and shop now use the same currency: 1 scored point = 1 P.
// The existing minimum is preserved at the new price scale, but separately disclosed.
export function capitalBreakdown(score,previous){
 const earned=score,prior=previous,bonus=Math.max(0,MIN_CAPITAL-earned);
 const credit=earned+bonus;
 return {earned,prior,bonus,credit,total:prior+credit};
}
function shop(s){
 phase(s,'shop',SHOP);
 s.players.forEach(p=>{p.capitalLedger=capitalBreakdown(p.score,p.money);p.money=p.capitalLedger.total;p.ready=false;p.purchased={};});
}
function startFight(s){
 phase(s,'battle',s.ruleset==='quick'?null:BATTLE);s.round++;
 s.dist=rng(28,64);
 s.wind=s.ruleset==='quick'?rng(-QUICK_WIND_STRENGTH,QUICK_WIND_STRENGTH):rng(-3,3);
 s.windNext=s.ruleset==='quick'?s.time+rng(QUICK_WIND_MIN,QUICK_WIND_MAX):null;
 s.projectiles=[];
 s.players.forEach(p=>{p.cooldown=0;p.slow=0;p.ready=false;p.dots=[]});
 s.botAt=s.time+2.5;
 event(s,'Kampf '+s.round,'round');
}
function changeQuickWind(s){
 // Host picks a meaningfully different wind; clients receive the same signed value and schedule.
 const candidates=Array.from({length:QUICK_WIND_STRENGTH*2+1},(_,i)=>i-QUICK_WIND_STRENGTH)
   .filter(w=>Math.abs(w-s.wind)>=2);
 s.wind=candidates[rng(0,candidates.length-1)];
 s.windNext=s.time+rng(QUICK_WIND_MIN,QUICK_WIND_MAX);
 event(s,'Windwechsel! Neu zielen','wind');
}
function combatEnd(s){
 if(s.players.some(p=>p.lp<=0)){
   phase(s,'ended',0);s.winner=s.players.every(p=>p.lp<=0)?-1:s.players.findIndex(p=>p.lp>0);s.projectiles=[];return;
 }
 countdown(s);
}
export function hasAmmo(p){return THROWS.some(i=>(p.inv[i.id]||0)>0)}
export function ammoCount(p){return THROWS.reduce((a,i)=>a+(p.inv[i.id]||0),0)}
export function shotVelocity(item,angle,power,seat){
 const r=angle*Math.PI/180, v=item.speed*power/100, d=seat===0?1:-1;
 return {vx:d*v*Math.cos(r),vy:v*Math.sin(r)};
}
export function shotOrigin(dist,seat){return {x:seat===0?1.9:dist-1.9,y:2.4}}
export function trajectory(dist,wind,seat,item,angle,power,maxT=7){
 const o=shotOrigin(dist,seat),v=shotVelocity(item,angle,power,seat),a=wind*.28*item.wind;
 // Exact endpoint, shared with the aim display: no missing last sample at ground level.
 const landingT=(v.vy+Math.sqrt(v.vy*v.vy+2*G*o.y))/G;
 const end=Math.min(maxT,landingT),point=t=>({x:o.x+v.vx*t+a*t*t/2,y:Math.max(0,o.y+v.vy*t-G*t*t/2)});
 const points=[];for(let t=0;t<end;t+=.09)points.push(point(t));
 points.push(point(end));return points;
}
// Deliberately approximate guide: vary the displayed power by several percentage points.
// Real physics is unchanged. The projected ground band is not a guaranteed collision position.
export function aimEnvelope(dist,wind,seat,item,angle,power){
 const spread=3+1.4*item.wind;
 const candidates=[clamp(power-spread,10,100),power,clamp(power+spread,10,100)]
   .map(p=>trajectory(dist,wind,seat,item,angle,p));
 const direction=seat===0?1:-1;const landing=pts=>pts.at(-1).x;
 candidates.sort((a,b)=>direction*(landing(a)-landing(b)));
 const near=candidates[0],far=candidates.at(-1);
 return {near,far,minX:Math.min(landing(near),landing(far)),maxX:Math.max(landing(near),landing(far))};
}
// A hit's accuracy comes from the closest approach to the geometric center,
// not the instant it first touches the outside edge of the hitbox.
// The distance is dimensionless (one unit = the edge of the target).
export function accuracyFactor(distance){
 return 1-.7*clamp((distance-.2)/.8,0,1);
}
export function powerFactor(power){
 // Weak throws still count. At 85% and above, full item damage is possible.
 return .55+.45*clamp((power-10)/75,0,1);
}
export function hitDamage(item,power,accuracy=1){
 return item.damage>0?clamp(Math.round(item.damage*powerFactor(power)*clamp(accuracy,.3,1)),1,item.damage):0;
}
function grade(accuracy){
 return accuracy>=.99?'Volltreffer':accuracy>=.65?'Guter Treffer':'Streiftreffer';
}
export function bodyAccuracy(dist,shot,targetX){
 const item=BY_ID[shot.item],o=shotOrigin(dist,shot.seat),v=shotVelocity(item,shot.angle,shot.power,shot.seat);
 const acc=shot.wind*.28*item.wind,groundT=(v.vy+Math.sqrt(v.vy*v.vy+2*G*o.y))/G;
 const centerY=BODY_HEIGHT/2;
 const distanceSquared=t=>{
  const dx=(o.x+v.vx*t+.5*acc*t*t-targetX)/BODY_HALF_WIDTH;
  const dy=(o.y+v.vy*t-.5*G*t*t-centerY)/centerY;
  return dx*dx+dy*dy;
 };
 // Sample the continuous unblocked trajectory and refine the best interval.
 // This keeps the score independent of the 60-Hz collision sampling.
 const n=Math.max(1,Math.ceil(groundT/.035)),dt=groundT/n;
 let bestT=0,best=distanceSquared(0);
 for(let i=1;i<=n;i++){const t=i*dt,d=distanceSquared(t);if(d<best){best=d;bestT=t}}
 let lo=Math.max(0,bestT-dt),hi=Math.min(groundT,bestT+dt);
 for(let i=0;i<18;i++){
  const a=(2*lo+hi)/3,b=(lo+2*hi)/3;
  if(distanceSquared(a)<=distanceSquared(b))hi=b;else lo=a;
 }
 return accuracyFactor(Math.sqrt(Math.min(best,distanceSquared((lo+hi)/2))));
}
function damage(s,seat,n,msg,x,y){
 const p=s.players[seat];const dealt=Math.min(p.lp,Math.max(0,Math.round(n)));p.lp-=dealt;s.players[1-seat].damage+=dealt;
 if(dealt)event(s,'−'+dealt+' LP'+(msg?' · '+msg:''),'hit',x,y,seat);
}
function impact(s,shot,seat,x,y,shield=false){
 const target=s.players[seat],item=BY_ID[shot.item];
 const half=shield?BY_ID[target.shield.id].height/2:BODY_HEIGHT/2;
 const accuracy=shield?accuracyFactor(Math.abs(y-half)/half):bodyAccuracy(s.dist,shot,seat===0?0:s.dist);
 const label=grade(accuracy);
 if(item.id==='practice'){event(s,'Test: '+label+(shield?' · Schild':''),'test',x,y,shot.seat);return}
 let dmg=hitDamage(item,shot.power,accuracy);const initial=dmg;
 s.players[shot.seat].hits++;
 if(shield&&target.shield){
  const sh=target.shield,mult=item.shieldMult||1;
  const blocked=Math.min(sh.hp,Math.round(dmg*mult));
  sh.hp-=blocked;dmg=Math.max(0,dmg-Math.ceil(blocked/mult));
  event(s,'−'+blocked+' Schild-HP · '+label,'shield',x,y,seat);
  if(sh.hp<=0){target.shield=null;event(s,'Schild kaputt!','break',x,y+1,seat)}
 }
 if(dmg>0){
  damage(s,seat,dmg,label,x,y);
  if(item.id==='banana'){target.slow=Math.max(target.slow,2);event(s,'Ausgerutscht!','special',x,y+2,seat)}
  // Existing bonuses remain additional, but scale with the damage quality
  // and any shield absorption (maximum 4 / 8 LP respectively).
  if(item.id==='sock'||item.id==='bees'){
   const maxBonus=item.id==='sock'?4:8;
   const budget=Math.round(maxBonus*accuracy*powerFactor(shot.power)*dmg/initial);
   if(budget>0)target.dots.push({delay:1,remaining:budget,amount:item.id==='sock'?1:2});
  }
 }
}
function throwItem(s,i,a){
 const p=s.players[i],item=BY_ID[a.id];
 if(s.settling||(s.left!==null&&s.left<=0)||p.lp<=0||!item||item.kind!=='throw')return false;
 const quick=s.ruleset==='quick';if(quick?item.id!==QUICK_COTTON.id:item.id===QUICK_COTTON.id)return false;
 const practice=item.id==='practice';
 if(!practice&&(p.cooldown>0||p.slow>0))return false;
 const angle=Number(a.angle),power=Number(a.power);
 if(!Number.isFinite(angle)||!Number.isFinite(power)||angle<15||angle>75||power<10||power>100)return false;
 if(practice){
  // Cap only simultaneous visual traces, never impose a cooldown or consume a paid shot.
  const tests=s.projectiles.filter(q=>q.seat===i&&q.item==='practice');
  if(tests.length>=16){const oldest=s.projectiles.findIndex(q=>q.id===tests[0].id);if(oldest>=0)s.projectiles.splice(oldest,1)}
 }else{
  if(!quick){if(item.id==='emergency'){if(hasAmmo(p))return false;}else if(!(p.inv[item.id]>0))return false;else p.inv[item.id]--;}
  p.cooldown=item.cd;p.aim=false;p.throws++;
 }
 const o=shotOrigin(s.dist,i),v=shotVelocity(item,angle,power,i);
 s.projectiles.push({id:s.nextId++,seat:i,item:item.id,x:o.x,y:o.y,vx:v.vx,vy:v.vy,angle,power,wind:s.wind,age:0});
 return true;
}
export function action(s,i,a){
 if(!s||s.paused||!a||typeof a!=='object'||!int(i)||i<0||i>1||a.phaseId!==s.phaseId)return false;
 const p=s.players[i],item=BY_ID[a.id];
 if(s.phase==='briefing'&&a.type==='ready'&&!p.ready){p.ready=true;return true}
 if(s.phase==='capital'&&a.type==='tap'&&a.gridId===s.gridId&&int(a.index)&&a.index>=0&&a.index<60&&!p.clicked.includes(a.index)){
   p.clicked.push(a.index);p.score+=s.grid[a.index];return true;
 }
 if(s.phase==='shop'&&!p.ready){
  if(a.type==='ready'){p.ready=true;return true}
  if(!item||item.id==='emergency'||item.id==='practice'||item.id===QUICK_COTTON.id)return false;
  if(a.type==='buy'&&p.money>=item.cost&&(p.inv[item.id]||0)<99){p.money-=item.cost;p.inv[item.id]=(p.inv[item.id]||0)+1;p.purchased[item.id]=(p.purchased[item.id]||0)+1;return true}
  if(a.type==='sell'&&p.purchased[item.id]>0&&p.inv[item.id]>0){p.money+=item.cost;p.inv[item.id]--;p.purchased[item.id]--;return true}
 }
 if(s.phase==='battle'&&!s.settling&&p.lp>0){
   if(s.ruleset==='quick')return a.type==='throw'&&a.id===QUICK_COTTON.id?throwItem(s,i,a):false;
   if(a.type==='throw')return throwItem(s,i,a);
   if(a.type==='shield'&&item?.kind==='shield'&&p.inv[item.id]>0&&!p.shield){
    p.inv[item.id]--;p.shield={id:item.id,hp:item.hp};event(s,'Schild aufgestellt','shield',i===0?4:s.dist-4,2,i);return true;
   }
   if(a.type==='special'&&item?.kind==='special'&&p.inv[item.id]>0){
    if(item.id==='aim'&&!p.aim){p.inv[item.id]--;p.aim=true;return true}
    if(item.id==='repair'&&p.shield&&p.shield.hp<BY_ID[p.shield.id].hp){p.inv[item.id]--;p.shield.hp=Math.min(BY_ID[p.shield.id].hp,p.shield.hp+25);event(s,'Schild repariert','shield',null,null,i);return true}
   }
 }
 return false;
}
function botTick(s,dt){
 const p=s.players[1],act=(a)=>action(s,1,{...a,phaseId:s.phaseId});
 if(s.phase==='briefing'&&!p.ready&&s.phaseTime>.65){act({type:'ready'})}
 else if(s.phase==='capital'){
  // Faires, etwa menschliches Tempo, aus demselben Zahlenfeld.
  if(Math.random()<dt*1.9){const opts=s.grid.map((v,i)=>({v,i})).filter(q=>q.v>=7&&!p.clicked.includes(q.i));if(opts.length){let q=opts[rng(0,opts.length-1)];act({type:'tap',index:q.i,gridId:s.gridId})}}
 }else if(s.phase==='shop'&&!p.ready&&s.phaseTime>1.2){
  if(!p.shield&&(!SHIELDS.some(x=>p.inv[x.id]>0))&&p.money>=BY_ID.wood.cost)act({type:'buy',id:'wood'});
  while(p.money>=BY_ID.tomato.cost){let pool=THROWS.filter(x=>x.cost<=p.money&&x.cost>=BY_ID.tomato.cost&&x.cost<=BY_ID.brick.cost&&(p.inv[x.id]||0)<99);if(!pool.length)break;if(!act({type:'buy',id:pool[rng(0,pool.length-1)].id}))break;}
  while(p.money>=BY_ID.cotton.cost&&(p.inv.cotton||0)<99)if(!act({type:'buy',id:'cotton'}))break;
  act({type:'ready'});
 }else if(s.phase==='battle'&&!s.settling){
  if(s.ruleset!=='quick'&&!p.shield){const sh=SHIELDS.filter(x=>p.inv[x.id]>0).at(-1);if(sh)act({type:'shield',id:sh.id})}
  if(s.time>=s.botAt&&p.cooldown<=0&&p.slow<=0){
   const pool=THROWS.filter(x=>p.inv[x.id]>0),item=s.ruleset==='quick'?QUICK_COTTON:pool.length?pool[rng(0,pool.length-1)]:FALLBACK;
   const angle=rng(31,63),r=angle*Math.PI/180;
   let power=100*Math.sqrt((s.dist-1.9)*G/Math.sin(2*r))/item.speed+rng(-6,6);
   // Der Bot darf auch danebenwerfen.
   act({type:'throw',id:item.id,angle,power:clamp(power,10,100)});
   s.botAt=s.time+item.cd+(s.ruleset==='quick'?rng(1,2):rng(2,5));
  }
 }
}
function crosses(x1,x2,plane){return (x1<=plane&&x2>=plane)||(x1>=plane&&x2<=plane)}
export function tick(s,dt){
 if(!s||s.paused||s.phase==='ended')return;
 dt=clamp(dt,0,.1);s.time+=dt;s.phaseTime+=dt;if(s.left!==null)s.left=Math.max(0,s.left-dt);
 if(s.bot)botTick(s,dt);
 if(s.phase==='briefing'){if(s.players.every(p=>p.ready))countdown(s);return}
 if(s.phase==='countdown'){if(s.left<=1e-6){if(s.ruleset==='quick')startFight(s);else capital(s)}return}
 if(s.phase==='capital'){
  if(s.left<=1e-6)shop(s);
  else if(Math.floor((s.phaseTime-dt)/3)!==Math.floor(s.phaseTime/3))newGrid(s);
  return;
 }
 if(s.phase==='shop'){if(s.players.every(p=>p.ready))startFight(s);return}
 if(s.phase!=='battle')return;
 if(s.ruleset==='quick'&&s.windNext!==null&&s.time>=s.windNext)changeQuickWind(s);
 s.players.forEach((p,i)=>{
  p.cooldown=Math.max(0,p.cooldown-dt);p.slow=Math.max(0,p.slow-dt);
  p.dots=p.dots.filter(dot=>{dot.delay-=dt;if(dot.delay<=0){dot.delay+=1;const amount=Math.min(dot.remaining,dot.amount);dot.remaining-=amount;damage(s,i,amount,'Folgeschaden',i===0?0:s.dist,4)}return dot.remaining>0});
 });
 s.projectiles=s.projectiles.filter(q=>{
  let d=dt*PHYSICS_RATE,px=q.x,py=q.y,acc=(q.wind??s.wind)*.28*BY_ID[q.item].wind;
  q.x+=q.vx*d+.5*acc*d*d;q.y+=q.vy*d-.5*G*d*d;q.vx+=acc*d;q.vy-=G*d;q.age+=dt;
  const enemy=1-q.seat,p=s.players[enemy],tx=enemy===0?0:s.dist,sp=tx+(enemy===0?4:-4);
  const heightAt=plane=>py+(q.y-py)*(plane-px)/(q.x-px||1);
  if(p.shield&&crosses(px,q.x,sp)&&heightAt(sp)>=0&&heightAt(sp)<=BY_ID[p.shield.id].height){
   impact(s,q,enemy,sp,heightAt(sp),true);return false;
  }
  // Body rectangle: 4.5 m wide, 4.1 m high. Detect both entry and descent.
  const inside=q.x>=tx-BODY_HALF_WIDTH&&q.x<=tx+BODY_HALF_WIDTH&&q.y>=0&&q.y<=BODY_HEIGHT;
  const entry=tx+(enemy===0?BODY_HALF_WIDTH:-BODY_HALF_WIDTH);
  if(inside||(crosses(px,q.x,entry)&&heightAt(entry)>=0&&heightAt(entry)<=BODY_HEIGHT)){
   impact(s,q,enemy,q.x,q.y,false);return false;
  }
  if(q.y<=0||q.x<-20||q.x>s.dist+20||q.age>10){
   if(q.item==='practice'){
    const land=q.y<=0&&py>0?px+(q.x-px)*py/(py-q.y):q.x;
    const distance=q.seat===0?land:s.dist-land;
    event(s,'Test: '+Math.round(distance)+' m · '+(distance<s.dist?'zu kurz':'zu weit'),'test',clamp(land,-7,s.dist+7),0,q.seat);
   }else event(s,'Daneben','miss',clamp(q.x,-7,s.dist+7),0,q.seat);
   return false;
  }
  return true;
 });
 // Bei einem Doppeltreffer im gleichen Simulationsschritt ist ein Unentschieden möglich.
 if(s.players.some(p=>p.lp<=0)){combatEnd(s);return}
 if(s.left!==null&&s.left<=1e-6){
  s.settling=true;
  s.projectiles=s.projectiles.filter(q=>q.item!=='practice');
  if(!s.projectiles.length&&!s.players.some(p=>p.dots.length))combatEnd(s);
 }
}
export function view(s,seat){
 if(!s)return null;
 const me=s.players[seat],other=s.players[1-seat];
 return {...s,players:s.players.map((p,i)=>i===seat?{...p}:{name:p.name,avatar:p.avatar,lp:p.lp,shield:p.shield,ready:p.ready,throws:p.throws,hits:p.hits,damage:p.damage,slow:p.slow}),grid:s.phase==='capital'?s.grid:[],projectiles:s.projectiles.filter(q=>q.item!=='practice'||q.seat===seat),events:s.events.filter(e=>e.kind!=='test'||e.seat===seat),botAt:undefined};
}
