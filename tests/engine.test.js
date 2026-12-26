import test from 'node:test';
import assert from 'node:assert/strict';
import {newMatch,tick,action,view,BY_ID,THROWS,FALLBACK,PRACTICE,QUICK_COTTON,QUICK_AIM_DEFAULTS,accuracyFactor,powerFactor,hitDamage,bodyAccuracy,QUICK_WIND_MIN,QUICK_WIND_MAX,QUICK_WIND_STRENGTH,PHYSICS_RATE,trajectory,aimEnvelope,capitalBreakdown,MIN_CAPITAL,COUNTDOWN,CAPITAL,SHOP,BATTLE} from '../engine.js';
const raw=()=>newMatch([{name:'A',avatar:0},{name:'B',avatar:1}]);
const step=(s,t)=>{for(let i=0;i<Math.ceil(t*60);i++)tick(s,1/60)};
const act=(s,i,a)=>action(s,i,{phaseId:s.phaseId,...a});
const untilCapital=s=>{for(let i=0;i<600&&s.phase!=='capital';i++)tick(s,1/60);assert.equal(s.phase,'capital');return s};
const fresh=()=>{const s=raw();act(s,0,{type:'ready'});act(s,1,{type:'ready'});return untilCapital(s)};

const battle=()=>{let s=fresh();step(s,30.1);act(s,0,{type:'ready'});act(s,1,{type:'ready'});step(s,.1);s.dist=35;s.wind=0;return s};
test('30 Sekunden Kapital, eindeutige Zahlenklicks, geheime Shop-Inventare',()=>{
 const s=fresh();assert.equal(s.phase,'capital');s.grid[0]=20;
 assert(act(s,0,{type:'tap',gridId:s.gridId,index:0}));assert(!act(s,0,{type:'tap',gridId:s.gridId,index:0}));assert.equal(s.players[0].score,20);
 step(s,30.1);assert.equal(s.phase,'shop');assert.equal(s.players[0].money,320);
 assert(act(s,0,{type:'buy',id:'wood'}));assert.equal(s.players[0].money,240);assert.equal(view(s,1).players[0].inv,undefined);
 assert(act(s,0,{type:'sell',id:'wood'}));assert.equal(s.players[0].money,320);
 assert(!act(s,0,{type:'sell',id:'wood'}));
});
test('beide können gleichzeitig werfen; Wurf verbraucht Vorrat und hat Cooldown',()=>{
 const s=battle();for(const p of s.players)p.inv.tomato=2;
 assert(act(s,0,{type:'throw',id:'tomato',angle:45,power:60}));assert(act(s,1,{type:'throw',id:'tomato',angle:45,power:60}));
 assert.equal(s.projectiles.length,2);assert.equal(s.players[0].inv.tomato,1);assert(!act(s,0,{type:'throw',id:'tomato',angle:45,power:60}));
 step(s,3);assert.equal(s.players[0].lp,96);assert.equal(s.players[1].lp,96);
});
test('Schilde verbrauchen Bestand und reduzieren Schaden, Spezial repariert',()=>{
 const s=battle();s.players[1].inv.wood=1;s.players[1].inv.repair=1;s.players[0].inv.tomato=1;
 assert(act(s,1,{type:'shield',id:'wood'}));assert(!act(s,1,{type:'shield',id:'wood'}));
 assert(act(s,0,{type:'throw',id:'tomato',angle:19,power:75}));step(s,4);
 assert(s.players[1].shield.hp<45);assert.equal(s.players[1].lp,100);
 assert(act(s,1,{type:'special',id:'repair'}));assert.equal(s.players[1].shield.hp,45);
});
test('Notfallmunition nur bei leerem Wurfinventar',()=>{
 const s=battle();s.players[0].inv.cotton=1;assert(!act(s,0,{type:'throw',id:'emergency',angle:45,power:60}));s.players[0].inv.cotton=0;
 assert(act(s,0,{type:'throw',id:'emergency',angle:45,power:60}));assert(!act(s,0,{type:'throw',id:'emergency',angle:45,power:60}));assert.equal(s.players[0].cooldown,8)
});
test('Nachkauf nach 120 Sekunden; LP, Guthaben und Restbestand bleiben',()=>{
 const s=battle();s.players[0].lp=72;s.players[0].inv.tomato=3;s.players[0].money=19;
 step(s,120.1);assert.equal(s.phase,'countdown');untilCapital(s);assert.equal(s.players[0].lp,72);assert.equal(s.players[0].inv.tomato,3);assert.equal(s.players[0].money,19)
});
test('Gleichzeitige tödliche Treffer enden unentschieden',()=>{
 const s=battle();for(const p of s.players){p.lp=4;p.inv.tomato=1};act(s,0,{type:'throw',id:'tomato',angle:45,power:60});act(s,1,{type:'throw',id:'tomato',angle:45,power:60});step(s,4);assert.equal(s.phase,'ended');assert.equal(s.winner,-1);
});
test('Pausierte Verbindung friert Zeit und Aktionen ein',()=>{const s=battle();let before=s.left;s.paused=true;step(s,5);assert.equal(s.left,before);assert(!act(s,0,{type:'throw',id:'emergency',angle:45,power:60}))});
test('Bot spielt Kapital, kauft selbstständig und beginnt zu werfen',()=>{
 const s=newMatch([{name:'A',avatar:0},{name:'Bot',avatar:1}],{bot:true});
 act(s,0,{type:'ready'});untilCapital(s);step(s,30.1);assert.equal(s.phase,'shop');const before=s.players[1].money;assert(before>=MIN_CAPITAL);
 act(s,0,{type:'ready'});step(s,2);assert.equal(s.phase,'battle');assert(s.players[1].money<before);
 step(s,20);assert(s.players[1].throws>0);
});
test('Zahlenspiele starten mit frischem Feld; Aktionen alter Phase werden abgewiesen',()=>{
 const s=fresh(),oldGrid=s.gridId,oldPhase=s.phaseId;step(s,3.1);assert.notEqual(s.gridId,oldGrid);
 assert(!act(s,0,{type:'tap',gridId:oldGrid,index:2}));step(s,27);assert(!action(s,0,{type:'ready',phaseId:oldPhase}))
});
test('Shop bleibt ohne Zeitlimit geöffnet, auch wenn ein Spieler längst bereit ist',()=>{
 const s=fresh();step(s,30.1);assert.equal(s.phase,'shop');assert.equal(s.left,null);
 assert(act(s,0,{type:'ready'}));step(s,600);
 assert.equal(s.phase,'shop');assert.equal(s.left,null);assert.equal(s.round,0);
 assert(act(s,1,{type:'buy',id:'wood'}));assert.equal(s.players[1].inv.wood,1);
 assert(!act(s,0,{type:'buy',id:'tomato'}));
 assert(act(s,1,{type:'ready'}));step(s,.05);
 assert.equal(s.phase,'battle');assert.equal(s.round,1);assert(s.left>119.9);
});
test('Auch beim Nachkauf gilt kein Zeitlimit, Bestände und LP bleiben erhalten',()=>{
 const s=battle();s.players[0].lp=64;s.players[0].inv.tomato=4;
 step(s,120.1);assert.equal(s.phase,'countdown');untilCapital(s);step(s,30.1);assert.equal(s.phase,'shop');
 step(s,180);assert.equal(s.phase,'shop');assert.equal(s.players[0].lp,64);assert.equal(s.players[0].inv.tomato,4);
 act(s,0,{type:'ready'});act(s,1,{type:'ready'});step(s,.05);assert.equal(s.round,2);assert.equal(s.phase,'battle');
});

test('Briefing wartet auf beide Spieler, danach startet der 3-Sekunden-Countdown synchron',()=>{
 const s=raw();assert.equal(s.phase,'briefing');assert.equal(s.left,null);
 assert(act(s,0,{type:'ready'}));step(s,50);assert.equal(s.phase,'briefing');assert.equal(s.players[0].ready,true);
 assert.equal(view(s,1).players[0].ready,true);assert.equal(view(s,0).grid.length,0);
 assert(act(s,1,{type:'ready'}));tick(s,1/60);assert.equal(s.phase,'countdown');assert.equal(s.left,COUNTDOWN);
 assert(!act(s,0,{type:'tap',gridId:s.gridId,index:0}));assert.equal(view(s,1).grid.length,0);
 step(s,2.9);assert.equal(s.phase,'countdown');assert(s.left>0);
 untilCapital(s);assert.equal(s.left,CAPITAL);assert.equal(s.grid.length,60);
});
test('Countdown pausiert bei Verbindungsverlust und startet die Kapitaljagd erst danach',()=>{
 const s=raw();act(s,0,{type:'ready'});act(s,1,{type:'ready'});tick(s,1/60);s.paused=true;step(s,60);
 assert.equal(s.phase,'countdown');assert.equal(s.left,COUNTDOWN);s.paused=false;untilCapital(s);assert.equal(s.grid.length,60);
});
test('Zielkorridor umschließt den tatsächlichen ungehinderten Landepunkt für alle Gegenstände',()=>{
 for(const item of [...THROWS,FALLBACK,PRACTICE,QUICK_COTTON])for(const seat of [0,1])for(const wind of [-3,0,3])for(const angle of [15,30,45,60,75])for(const power of [10,25,55,80,100]){
  const t=trajectory(45,wind,seat,item,angle,power),e=aimEnvelope(45,wind,seat,item,angle,power),landing=t.at(-1);
  assert(landing.y<1e-8);assert(Number.isFinite(e.minX)&&Number.isFinite(e.maxX));
  assert(landing.x>=e.minX-1e-8&&landing.x<=e.maxX+1e-8);
  assert(e.near.length>3&&e.far.length>3);
 }
});
test('Zielkorridor reagiert auf Wurfstärke/Winkel und ist für beide Spieler gespiegelt',()=>{
 const item=BY_ID.tomato,d=45;
 const low=aimEnvelope(d,0,0,item,45,40),high=aimEnvelope(d,0,0,item,45,70),angled=aimEnvelope(d,0,0,item,75,70);
 assert(high.minX>low.maxX);assert(angled.maxX<high.maxX);
 const a=aimEnvelope(d,3,0,item,45,65),b=aimEnvelope(d,-3,1,item,45,65);
 assert(Math.abs(a.minX-(d-b.maxX))<1e-8);assert(Math.abs(a.maxX-(d-b.minX))<1e-8);
});

test('Jeder erspielte Punkt ist direkt ein Einkaufspunkt, Rest bleibt vollständig erhalten',()=>{
 const s=fresh();s.players[0].money=53;s.players[0].score=567;
 step(s,30.1);
 assert.equal(s.players[0].money,620);
 assert.deepEqual(s.players[0].capitalLedger,{earned:567,prior:53,bonus:0,credit:567,total:620});
 assert.equal(view(s,1).players[0].capitalLedger,undefined);
 assert.equal(BY_ID.tomato.cost,24);assert.equal(BY_ID.sock.cost,40);assert.equal(BY_ID.coconut.cost,64);assert.equal(BY_ID.wood.cost,80);
 assert(act(s,0,{type:'buy',id:'tomato'}));assert.equal(s.players[0].money,596);
 assert(act(s,0,{type:'sell',id:'tomato'}));assert.equal(s.players[0].money,620);
});
test('Mindestbudget wird separat aufgestockt und mindert kein Restguthaben',()=>{
 const l=capitalBreakdown(250,50);assert.deepEqual(l,{earned:250,prior:50,bonus:70,credit:320,total:370});
 assert.equal(capitalBreakdown(-35,80).total,400);assert.equal(capitalBreakdown(-35,80).bonus,355);
 assert.equal(capitalBreakdown(320,50).bonus,0);assert.equal(capitalBreakdown(321,50).total,371);
 const s=fresh();s.players[0].money=50;s.players[0].score=250;step(s,30.1);
 assert.deepEqual(s.players[0].capitalLedger,l);assert.equal(s.players[0].money,370);
});
test('Jede Shop-Runde nutzt eine neue transparente Abrechnung statt alter Umrechnung',()=>{
 const s=battle();s.players[0].money=97;step(s,120.1);untilCapital(s);
 s.players[0].score=432;step(s,30.1);
 assert.equal(s.players[0].money,529);assert.equal(s.players[0].capitalLedger.prior,97);
 assert.equal(s.players[0].capitalLedger.earned,432);
});
test('Normaler Wattebausch ist nach einer Sekunde nachgeladen; Notfall bleibt bei acht Sekunden',()=>{
 const s=battle();s.players[0].inv.cotton=3;
 assert.equal(BY_ID.cotton.cd,1);assert.equal(FALLBACK.cd,8);
 assert(act(s,0,{type:'throw',id:'cotton',angle:45,power:60}));
 assert.equal(s.players[0].cooldown,1);
 step(s,.5);
 assert(!act(s,0,{type:'throw',id:'cotton',angle:45,power:60}));
 step(s,.55);
 assert(act(s,0,{type:'throw',id:'cotton',angle:45,power:60}));
 assert.equal(s.players[0].inv.cotton,1);
});

test('Standard-Testwurf ist kostenlos, unbegrenzt, ohne Nachladezeit und auch bei voller Munition benutzbar',()=>{
 const s=battle();const p=s.players[0];p.inv.tomato=2;const money=p.money;
 assert.equal(PRACTICE.cost,0);assert.equal(PRACTICE.cd,0);assert.equal(PRACTICE.damage,0);
 assert(act(s,0,{type:'throw',id:'practice',angle:45,power:60}));
 assert(act(s,0,{type:'throw',id:'practice',angle:45,power:60}));
 assert.equal(p.cooldown,0);assert.equal(p.inv.tomato,2);assert.equal(p.money,money);assert.equal(p.throws,0);
 assert.equal(view(s,0).projectiles.length,2);assert.equal(view(s,1).projectiles.length,0);
 step(s,4);assert.equal(s.players[1].lp,100);assert.equal(p.hits,0);assert.equal(p.damage,0);
 assert(s.events.some(e=>e.kind==='test'));assert(!view(s,1).events.some(e=>e.kind==='test'));
});
test('Testwurf schadet weder dem Schild noch der Figur und verbraucht eine Zielhilfe nicht',()=>{
 const s=battle();const p=s.players[0],q=s.players[1];q.inv.wood=1;p.inv.aim=1;
 act(s,1,{type:'shield',id:'wood'});act(s,0,{type:'special',id:'aim'});
 assert(act(s,0,{type:'throw',id:'practice',angle:19,power:75}));step(s,4);
 assert.equal(q.shield.hp,45);assert.equal(q.lp,100);assert.equal(p.aim,true);
 assert(s.events.some(e=>e.kind==='test'&&e.label.includes('Schild')));
});
test('Standard-Testwurf funktioniert während der regulären Nachladezeit, setzt sie aber nicht zurück',()=>{
 const s=battle();const p=s.players[0];p.inv.tomato=2;
 assert(act(s,0,{type:'throw',id:'tomato',angle:45,power:60}));
 assert.equal(p.cooldown,3);assert(act(s,0,{type:'throw',id:'practice',angle:45,power:60}));
 assert.equal(p.cooldown,3);assert(!act(s,0,{type:'throw',id:'tomato',angle:45,power:60}));
 step(s,3.05);assert.equal(s.players[1].lp,96);assert.equal(p.throws,1);
});
test('Testgeschosse können nicht gekauft werden und halten den Nachkauf nicht auf',()=>{
 const s=fresh();step(s,30.1);assert(!act(s,0,{type:'buy',id:'practice'}));
 act(s,0,{type:'ready'});act(s,1,{type:'ready'});step(s,.1);
 s.left=.1;assert(act(s,0,{type:'throw',id:'practice',angle:75,power:100}));step(s,.2);
 assert.equal(s.phase,'countdown');assert(!s.projectiles.length);
});
test('Beliebig häufige Testwürfe begrenzen nur die sichtbaren Testspuren, nicht normale Würfe',()=>{
 const s=battle();for(let i=0;i<30;i++)assert(act(s,0,{type:'throw',id:'practice',angle:45,power:60}));
 assert.equal(s.projectiles.filter(q=>q.item==='practice').length,16);
 s.players[0].inv.tomato=1;assert(act(s,0,{type:'throw',id:'tomato',angle:45,power:60}));
 assert.equal(s.projectiles.filter(q=>q.item==='tomato').length,1);
});

const quickBattle=(bot=false)=>{
 const s=newMatch([{name:'A',avatar:0},{name:'B',avatar:2}],{ruleset:'quick',bot});
 assert.equal(s.phase,'briefing');act(s,0,{type:'ready'});if(!bot)act(s,1,{type:'ready'});
 for(let i=0;i<600&&s.phase!=='battle';i++){assert(['briefing','countdown'].includes(s.phase));tick(s,1/60)}
 assert.equal(s.phase,'battle');s.dist=35;s.wind=0;s.windNext=s.time+1000;return s;
};
test('Schnellduell überspringt Zahlenspiel und Shop, beginnt nach Countdown mit 100 LP und hat kein Zeitlimit',()=>{
 const s=quickBattle();
 assert.equal(s.left,null);assert.equal(s.ruleset,'quick');assert.equal(view(s,1).ruleset,'quick');
 assert(s.players.every(p=>p.lp===100&&p.money===0&&Object.keys(p.inv).length===0&&!p.shield));
 step(s,180);assert.equal(s.phase,'battle');assert.equal(s.round,1);assert.equal(s.left,null);
});
test('Schnellduell: unbegrenzte Wattebäusche verursachen abgestuften Schaden ohne Verbrauch',()=>{
 const s=quickBattle(),p=s.players[0];
 assert.equal(QUICK_COTTON.damage,5);assert.equal(QUICK_COTTON.cd,1);
 assert(act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));
 assert(!act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));
 assert(act(s,1,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));
 step(s,3);assert.equal(s.players[0].lp,96);assert.equal(s.players[1].lp,96);
 assert.equal(p.money,0);assert.equal(Object.keys(p.inv).length,0);
 assert(act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));
 step(s,3);assert.equal(s.players[1].lp,92);assert.equal(s.phase,'battle');
});
test('Schnellduell erlaubt keine anderen Angriffe, Schilde, Spezialgegenstände oder Testwürfe',()=>{
 const s=quickBattle();s.players[0].inv={tomato:2,wood:1,aim:1};
 assert(!act(s,0,{type:'throw',id:'tomato',angle:45,power:60}));
 assert(!act(s,0,{type:'throw',id:'practice',angle:45,power:60}));
 assert(!act(s,0,{type:'shield',id:'wood'}));assert(!act(s,0,{type:'special',id:'aim'}));
 assert(!act(s,0,{type:'buy',id:'cotton'}));assert.equal(s.players[0].shield,null);
 assert(!act(battle(),0,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));
});
test('Zwanzig Volltreffer mit maximalem Schaden beenden das Schnellduell',()=>{
 const s=quickBattle();
 for(let i=0;i<20;i++){assert(act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:15,power:85}));step(s,3);}
 assert.equal(s.phase,'ended');assert.equal(s.winner,0);assert.equal(s.players[1].lp,0);assert.equal(s.players[0].damage,100);assert.equal(s.players[0].hits,20);
});
test('Schnellduell gegen Bot nutzt ausschließlich unbegrenzte Wattebäusche',()=>{
 const s=quickBattle(true);step(s,20);assert(s.players[1].throws>0);assert(s.projectiles.every(q=>q.item===QUICK_COTTON.id));assert.equal(s.players[1].shield,null);assert.equal(s.players[1].money,0);
});

test('Schnellduell: wechselnder Wind bleibt für beide Spieler synchron und unterscheidet sich deutlich',()=>{
 const s=quickBattle();
 s.wind=0;s.windNext=s.time+.25;
 for(let i=0;i<8;i++){
  const old=s.wind,deadline=s.windNext;
  step(s,deadline-s.time+.05);
  assert(Math.abs(s.wind-old)>=2);
  assert(Math.abs(s.wind)<=QUICK_WIND_STRENGTH);
  assert(s.windNext-s.time>=QUICK_WIND_MIN-.1);
  assert(s.windNext-s.time<=QUICK_WIND_MAX);
  assert.equal(view(s,0).wind,view(s,1).wind);
  assert.equal(view(s,0).windNext,view(s,1).windNext);
  assert.equal(s.events.at(-1).kind,'wind');
 }
 const before={wind:s.wind,next:s.windNext,time:s.time};
 s.paused=true;step(s,30);
 assert.deepEqual({wind:s.wind,next:s.windNext,time:s.time},before);
});
test('Bereits fliegende Wattebäusche behalten ihren Abwurfswind auch beim Windwechsel',()=>{
 const s=quickBattle();s.wind=-3;s.windNext=s.time+.25;
 assert(act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:75,power:95}));
 const q=s.projectiles[0],vx=q.vx;
 assert.equal(q.wind,-3);
 step(s,.3);
 assert(Math.abs(s.wind+3)>=2);
 assert.equal(q.wind,-3);
 assert(Math.abs(q.vx-(vx-3*.28*QUICK_COTTON.wind*.3*PHYSICS_RATE))<1e-8);
 step(s,.75);
 assert(act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:75,power:95}));
 assert.equal(s.projectiles.at(-1).wind,s.wind);
 assert(s.projectiles.includes(q));
});
test('Klassischer Modus: Wind bleibt innerhalb der Kampfphase konstant',()=>{
 const s=battle();s.wind=3;assert.equal(s.windNext,null);
 step(s,60);assert.equal(s.wind,3);assert.equal(s.windNext,null);
});
test('Schnellduell: Regler-Mittelstellung und Wurfzähler für persönliche Wurfbestätigung',()=>{
 const s=quickBattle(),p=s.players[0];
 assert.deepEqual(QUICK_AIM_DEFAULTS,{angle:45,power:55});
 assert(act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));
 assert.equal(view(s,0).players[0].throws,1);
 assert(!act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));
 assert.equal(p.throws,1);
 assert.equal(view(s,1).players[1].throws,0);
});
test('Auch beim stärksten Gegenwind ist die maximale Duelldistanz für beide Seiten erreichbar',()=>{
 for(const seat of [0,1]){
  const wind=seat===0?-QUICK_WIND_STRENGTH:QUICK_WIND_STRENGTH;
  const t=trajectory(64,wind,seat,QUICK_COTTON,40,100).at(-1);
  assert(seat===0?t.x>=64:t.x<=0);
 }
});

test('Schadensfaktor ist monoton, begrenzt und jeder echte Treffer kostet mindestens einen Punkt',()=>{
 for(const item of [...THROWS,FALLBACK,PRACTICE,QUICK_COTTON]){
  assert.equal(hitDamage(item,100,1),item.damage);
  for(const power of [10,30,50,70,85,100]){
   const edge=hitDamage(item,power,accuracyFactor(1)),center=hitDamage(item,power,accuracyFactor(0));
   assert(edge<=center&&center<=item.damage);
   assert(edge>=(item.damage?1:0));
   assert(center>=hitDamage(item,Math.max(10,power-10),1));
  }
 }
 assert.equal(hitDamage(BY_ID.sock,85,accuracyFactor(0)),20);
 assert.equal(hitDamage(BY_ID.sock,85,accuracyFactor(1)),6);
 assert.equal(hitDamage(BY_ID.sock,60,accuracyFactor(0)),17);
 assert.equal(hitDamage(BY_ID.sock,60,accuracyFactor(1)),5);
 assert.equal(powerFactor(85),1);
});
function oneShot(s,seat,id,angle,power){
 if(s.ruleset==='classic'&&id!=='practice')s.players[seat].inv[id]=1;
 assert(act(s,seat,{type:'throw',id,angle,power}));
 step(s,5);
 return {damage:s.players[seat].damage,events:s.events};
}
test('Reale Flugbahn: Volltreffer, Streiftreffer und Fehlschuss verursachen unterschiedlichen Schaden',()=>{
 const full=oneShot(battle(),0,'sock',15,85);
 const weak=oneShot(battle(),0,'sock',45,60);
 const graze=oneShot(battle(),0,'sock',56,60);
 const miss=oneShot(battle(),0,'sock',45,20);
 const direct=x=>x.events.find(e=>e.kind==='hit'&&!e.label.includes('Folgeschaden'));
 assert.equal(direct(full).label,'−20 LP · Volltreffer');
 assert(direct(weak).label.includes('Volltreffer'));
 assert(direct(graze).label.includes('Streiftreffer'));
 assert(full.damage>weak.damage&&weak.damage>graze.damage&&graze.damage>0);
 assert.equal(miss.damage,0);
 assert.equal(direct(miss),undefined);
});
test('Schnellduell: mittige kräftige Treffer 5 LP, Randtreffer weniger und mindestens 1 LP',()=>{
 const full=oneShot(quickBattle(),0,QUICK_COTTON.id,15,85);
 const mid=oneShot(quickBattle(),0,QUICK_COTTON.id,45,60);
 const edge=oneShot(quickBattle(),0,QUICK_COTTON.id,56,60);
 assert.equal(full.damage,5);assert.equal(mid.damage,4);assert(edge.damage>=1&&edge.damage<mid.damage);
 assert.equal(oneShot(quickBattle(),0,QUICK_COTTON.id,45,20).damage,0);
 const s=quickBattle();
 for(let i=0;i<20;i++){assert(act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));step(s,3)}
 assert.equal(s.phase,'battle');assert.equal(s.players[1].lp,20);
 for(let i=0;i<5;i++){assert(act(s,0,{type:'throw',id:QUICK_COTTON.id,angle:45,power:60}));step(s,3)}
 assert.equal(s.phase,'ended');assert.equal(s.winner,0);assert.equal(s.players[0].hits,25);
});
test('Spiegelsymmetrische Flugbahn ergibt dieselbe Treffergüte für beide Spieler',()=>{
 for(const item of [...THROWS,QUICK_COTTON])for(const wind of [-5,0,5]){
  const a=bodyAccuracy(35,{item:item.id,angle:39,power:65,wind,seat:0},35);
  const b=bodyAccuracy(35,{item:item.id,angle:39,power:65,wind:-wind,seat:1},0);
  assert(Math.abs(a-b)<1e-8);
 }
});
test('Schilde erleiden bei einem mittigen Treffer mehr Schaden als am Rand, ohne LP-Schaden',()=>{
 const shot=(angle,power)=>{
  const s=battle();s.players[1].shield={id:'wood',hp:45};
  oneShot(s,0,'tomato',angle,power);
  assert.equal(s.players[1].lp,100);
  return 45-s.players[1].shield.hp;
 };
 // At the shield plane, these two shots hit near the center and lower edge respectively.
 assert(shot(16,75)>shot(20,75));
});
test('Schildbonus und Folgeschäden bleiben begrenzt; ein Schild kann den gesamten Schaden abfangen',()=>{
 const s=battle();s.players[1].shield={id:'wall',hp:80};
 oneShot(s,0,'brick',17,75);
 assert(s.players[1].shield.hp<80&&s.players[1].lp===100);
 const s2=battle();s2.players[1].shield={id:'wall',hp:80};
 oneShot(s2,0,'sock',19,75);
 assert.equal(s2.players[1].lp,100);assert.equal(s2.players[1].dots.length,0);
 const t=battle();t.players[0].inv.sock=1;assert(act(t,0,{type:'throw',id:'sock',angle:15,power:85}));step(t,10);
 assert.equal(t.players[0].damage,24);assert.equal(t.players[1].dots.length,0);
});
