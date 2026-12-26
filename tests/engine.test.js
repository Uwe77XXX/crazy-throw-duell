import test from 'node:test';
import assert from 'node:assert/strict';
import {newMatch,tick,action,view,BY_ID,trajectory,CAPITAL,SHOP,BATTLE} from '../engine.js';
const fresh=()=>newMatch([{name:'A',avatar:0},{name:'B',avatar:1}]);
const step=(s,t)=>{for(let i=0;i<Math.ceil(t*60);i++)tick(s,1/60)};
const act=(s,i,a)=>action(s,i,{phaseId:s.phaseId,...a});
const battle=()=>{let s=fresh();step(s,30.1);act(s,0,{type:'ready'});act(s,1,{type:'ready'});step(s,.1);s.dist=35;s.wind=0;return s};
test('30 Sekunden Kapital, eindeutige Zahlenklicks, geheime Shop-Inventare',()=>{
 const s=fresh();assert.equal(s.phase,'capital');s.grid[0]=20;
 assert(act(s,0,{type:'tap',gridId:s.gridId,index:0}));assert(!act(s,0,{type:'tap',gridId:s.gridId,index:0}));assert.equal(s.players[0].score,20);
 step(s,30.1);assert.equal(s.phase,'shop');assert.equal(s.players[0].money,40);
 assert(act(s,0,{type:'buy',id:'wood'}));assert.equal(s.players[0].money,30);assert.equal(view(s,1).players[0].inv,undefined);
 assert(act(s,0,{type:'sell',id:'wood'}));assert.equal(s.players[0].money,40);
 assert(!act(s,0,{type:'sell',id:'wood'}));
});
test('beide können gleichzeitig werfen; Wurf verbraucht Vorrat und hat Cooldown',()=>{
 const s=battle();for(const p of s.players)p.inv.tomato=2;
 assert(act(s,0,{type:'throw',id:'tomato',angle:45,power:60}));assert(act(s,1,{type:'throw',id:'tomato',angle:45,power:60}));
 assert.equal(s.projectiles.length,2);assert.equal(s.players[0].inv.tomato,1);assert(!act(s,0,{type:'throw',id:'tomato',angle:45,power:60}));
 step(s,3);assert.equal(s.players[0].lp,90);assert.equal(s.players[1].lp,90);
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
 step(s,120.1);assert.equal(s.phase,'capital');assert.equal(s.players[0].lp,72);assert.equal(s.players[0].inv.tomato,3);assert.equal(s.players[0].money,19)
});
test('Gleichzeitige tödliche Treffer enden unentschieden',()=>{
 const s=battle();for(const p of s.players){p.lp=10;p.inv.tomato=1};act(s,0,{type:'throw',id:'tomato',angle:45,power:60});act(s,1,{type:'throw',id:'tomato',angle:45,power:60});step(s,4);assert.equal(s.phase,'ended');assert.equal(s.winner,-1);
});
test('Pausierte Verbindung friert Zeit und Aktionen ein',()=>{const s=battle();let before=s.left;s.paused=true;step(s,5);assert.equal(s.left,before);assert(!act(s,0,{type:'throw',id:'emergency',angle:45,power:60}))});
test('Bot spielt Kapital, kauft selbstständig und beginnt zu werfen',()=>{
 const s=newMatch([{name:'A',avatar:0},{name:'Bot',avatar:1}],{bot:true});
 step(s,30.1);assert.equal(s.phase,'shop');const before=s.players[1].money;assert(before>=40);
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
 step(s,120.1);assert.equal(s.phase,'capital');step(s,30.1);assert.equal(s.phase,'shop');
 step(s,180);assert.equal(s.phase,'shop');assert.equal(s.players[0].lp,64);assert.equal(s.players[0].inv.tomato,4);
 act(s,0,{type:'ready'});act(s,1,{type:'ready'});step(s,.05);assert.equal(s.round,2);assert.equal(s.phase,'battle');
});
