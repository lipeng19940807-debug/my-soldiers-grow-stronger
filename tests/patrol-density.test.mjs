import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {defaultExpedition,normalizeExpeditionProfile,validateExpedition,advanceWorld,beginEncounter,settleEncounter,CAMP} from '../src/expedition.js';
import {defaultNorth,northStep,northComplete,northTarget,validateNorth,NORTH} from '../src/region-north.js';
const freshP=()=>normalizeExpeditionProfile(fresh());
const tick=(p,n)=>{for(let i=0;i<n;i++){const r=advanceWorld(p,.25,{active:true});assert.ok(r.ok,r.message);p=r.profile;}return p;};
test('bounded slots increase density without scaling original patrol power',()=>{
 const p=freshP();assert.equal(p.expedition.patrols.length,6);assert.equal(p.expedition.patrols.filter(p=>p.alive).length,5);
 assert.equal(p.expedition.north.patrols.length,6);assert.equal(northTarget(p.expedition.north,'patrol','north-patrol-pass').enemyCount,65);
 assert.equal(northTarget(p.expedition.north,'patrol','north-scout-west').enemyCount,24);
 assert.equal(tick(p,2).expedition.patrols.find(p=>p.id==='scout3').alive,false);
 p.expedition.forts=['fort1'];assert.equal(tick(p,2).expedition.patrols.find(p=>p.id==='scout3').alive,true);
});
test('exact old save migration preserves pending fights, dead patrols and resources; no reroll on reload',()=>{
 let p=freshP();p.expedition.patrols=p.expedition.patrols.slice(0,3);p.expedition.north.patrols=p.expedition.north.patrols.slice(0,3);
 p.expedition.patrols[1].alive=false;p.expedition.patrols[1].respawnDay=6;p.expedition.north.patrols[0].alive=false;
 p.expedition.player={x:600,y:580};const b=beginEncounter(p,'patrol','patrol1');assert.ok(b.ok);
 // Simulate a legacy pending save by stripping only newly introduced slots.
 p=b.profile;p.expedition.patrols=p.expedition.patrols.slice(0,3);p.expedition.north.patrols=p.expedition.north.patrols.slice(0,3);
 const before=structuredClone(p),n=normalizeExpeditionProfile(p);assert.deepEqual(p,before);assert.deepEqual(n.expedition.pendingEncounter,p.expedition.pendingEncounter);
 assert.equal(n.gold,p.gold);assert.equal(n.expedition.food,p.expedition.food);assert.equal(n.expedition.patrols[1].respawnDay,6);assert.equal(n.expedition.north.patrols[0].alive,false);
 assert.deepEqual(normalizeExpeditionProfile(JSON.parse(JSON.stringify(n))),n);assert.ok(validateExpedition(n.expedition));
 for(const count of [0,1,2,4,5,7]){const e=defaultExpedition();e.patrols=e.patrols.slice(0,count);if(count===7)e.patrols.push({...e.patrols[0]});assert.equal(validateExpedition(e),false);}
});
test('scout victory has small bounded reward, cooldown survives reload, and duplicate receipts fail',()=>{
 let p=freshP();const scout=p.expedition.patrols.find(p=>p.id==='scout1');p.expedition.player={x:scout.x,y:scout.y};const b=beginEncounter(p,'patrol',scout.id);assert.ok(b.ok);assert.equal(b.encounter.enemyCount,6);
 const outcome={id:b.encounter.id,result:'win',survivors:b.encounter.army},won=settleEncounter(b.profile,outcome);assert.ok(won.ok);assert.deepEqual(won.loot,{gold:20,food:8,xp:8,materials:4,spirit:1});
 p=normalizeExpeditionProfile(JSON.parse(JSON.stringify(won.profile)));const deadline=p.expedition.patrols.find(p=>p.id===scout.id).respawnAt;assert.ok(deadline>=75&&deadline<=120);assert.equal(settleEncounter(p,outcome).ok,false);assert.equal(beginEncounter(p,'patrol',scout.id).ok,false);
 // Remain on the defeated origin beyond the timer: never spawn on the player.
 p.expedition.patrols.forEach(q=>{if(q.id!==scout.id){q.alive=false;q.respawnDay=999;q.respawnAt=999999;}});p=tick(p,500);assert.equal(p.expedition.patrols.find(p=>p.id===scout.id).alive,false);
 p.expedition.player={x:CAMP.x,y:CAMP.y};p=tick(p,1);assert.equal(p.expedition.patrols.find(p=>p.id===scout.id).alive,true);assert.ok(validateExpedition(p.expedition));
});
test('camp cannot be captured, no active time means no farming, and resource consumption remains daily',()=>{
 let p=freshP();p.expedition.patrols.forEach(q=>Object.assign(q,{x:CAMP.x+20,y:CAMP.y}));const old=structuredClone(p);
 assert.deepEqual(advanceWorld(p,999,{active:false}).profile,p);p=tick(p,480);assert.equal(p.expedition.pendingEncounter,null);assert.equal(p.expedition.day,2);assert.equal(p.gold,old.gold);assert.equal(p.expedition.food,112);
});
test('north scouts renew with finite cooldown, stay away from player, and owning forts suppress them permanently',()=>{
 let s=defaultNorth(),id='north-scout-west',o=NORTH.patrolOrigins.find(o=>o.id===id);s.player={x:o.x,y:o.y};s=northComplete(s,'patrol',id);const due=s.patrols.find(p=>p.id===id).respawnAt;assert.ok(due>=90&&due<=130);
 s.elapsed=due;let r=northStep(s,.25,{active:true,deployed:0});assert.equal(r.state.patrols.find(p=>p.id===id).alive,false);
 r.state.player={x:NORTH.camp.x,y:NORTH.camp.y};s=northStep(r.state,.25,{active:true,deployed:24,seed:37}).state;assert.equal(s.patrols.find(p=>p.id===id).alive,true);assert.ok(validateNorth(s));
 s=northComplete(s,'fort',o.sourceId);s.elapsed+=1000;s=northStep(s,.25,{active:true,deployed:24}).state;assert.equal(s.patrols.find(p=>p.id===id).alive,false);assert.ok(validateNorth(s));
});
test('32 seeds preserve deterministic bounded spawns, JSON resume and combat stats from trusted config',()=>{
 const points=new Set();for(let seed=1;seed<=32;seed++){
 let p=freshP();p.expedition.seed=seed;const q=p.expedition.patrols.find(q=>q.id==='scout1');Object.assign(q,{alive:false,respawnAt:0,enemyCount:999,difficulty:80});
 const a=tick(p,1),b=tick(JSON.parse(JSON.stringify(p)),1);assert.deepEqual(a,b);assert.equal(a.expedition.patrols.length,6);assert.ok(validateExpedition(a.expedition));const scout=a.expedition.patrols.find(p=>p.id==='scout1');points.add(`${scout.x},${scout.y}`);a.expedition.player={x:scout.x,y:scout.y};assert.equal(beginEncounter(a,'patrol',scout.id).encounter.enemyCount,6);
 }assert.equal(points.size,32);
});
