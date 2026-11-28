import test from 'node:test';import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {validate} from '../src/save.js';
import {normalizeExpeditionProfile,frontierStatus,FORTS,interact,beginEncounter,settleEncounter,resourceSummary,encounterArmy,getWorldEntities,upgradeUnit} from '../src/expedition.js';
import {FieldBattle} from '../src/field-battle.js';
const ready=()=>{const p=normalizeExpeditionProfile(fresh());p.expedition.forts=FORTS.map(f=>f.id);p.expedition.player={x:1580,y:180};return p};
const win=p=>settleEncounter(p,{id:p.expedition.pendingEncounter.id,result:'win',survivors:p.expedition.pendingEncounter.army.map(a=>({type:a.type,count:a.count,merc:a.merc}))});
test('frontier is gated by actual forts and physical mountain-pass location',()=>{const p=normalizeExpeditionProfile(fresh());assert.equal(interact(p,'frontier','frontier').ok,false);const q=ready(),r=interact(q,'frontier','frontier');assert.ok(r.ok);assert.equal(r.event.enemyCount,80);assert.equal(r.event.nextLevelCap,20);assert.equal(q.expedition.frontierWins,undefined);q.expedition.player={x:180,y:820};assert.equal(beginEncounter(q,'frontier','frontier').ok,false);assert.equal(beginEncounter(ready(),'frontier','bogus').ok,false)});
test('eight frontier tiers preserve inventory and reward once, opening cap up to 80',()=>{let p=ready();for(let tier=1;tier<=8;tier++){assert.equal(frontierStatus(p).tier,tier);p=beginEncounter(p,'frontier','frontier').profile;assert.ok(validate(p));const id=p.expedition.pendingEncounter.id,r=win(p);assert.ok(r.ok);assert.equal(r.profile.expedition.frontierWins,tier);assert.equal(r.loot.gold,frontierStatus(p).loot.gold);assert.equal(resourceSummary(r.profile).levelCap,Math.min(80,10+tier*10));assert.equal(settleEncounter(r.profile,{id,result:'win',survivors:[]}).ok,false);p=r.profile}assert.equal(frontierStatus(p).tier,8);assert.ok(validate(p));p.gold=1e6;p.expedition.army[0].level=79;const up=upgradeUnit(p,0);assert.ok(up.ok);assert.equal(up.profile.expedition.army[0].level,80);assert.equal(upgradeUnit(up.profile,0).ok,false);assert.equal(upgradeUnit(up.profile,0).message,'已达兵种最高等级80级')});
test('frontier loss does not raise tier and returns only real survivors',()=>{let p=beginEncounter(ready(),'frontier','frontier').profile;const r=settleEncounter(p,{id:p.expedition.pendingEncounter.id,result:'retreat',survivors:[{type:0,count:5,merc:0}]});assert.ok(r.ok);assert.equal(r.profile.expedition.frontierWins,undefined);assert.equal(resourceSummary(r.profile).levelCap,10);assert.equal(r.profile.expedition.army[0].trained,5);assert.equal(r.loot.gold,0);assert.equal(r.profile.expedition.player.x,180)});
test('frontier 1000 versus 1000 actually fields 500 each with bounded reserves',()=>{const p=ready();p.expedition.frontierWins=7;p.expedition.army={0:{trained:1000,merc:0,deployed:1000,level:80,skill:10}};const r=beginEncounter(p,'frontier','frontier');assert.ok(r.ok);const e=r.encounter,b=new FieldBattle({player:e.army,enemy:encounterArmy(e),initialCap:500,profile:p,terrain:e.terrain});assert.deepEqual(b.summary().active,[500,500]);assert.deepEqual(b.summary().reserve,[500,500]);assert.equal(encounterArmy(e).reduce((s,a)=>s+a.count,0),1000);assert.ok(getWorldEntities(p).some(e=>e.kind==='frontier'));const bad=structuredClone(r.profile);bad.expedition.pendingEncounter.difficulty=1;assert.equal(validate(bad),false)});
test('previous frontier tier can supply repeat battles without advancing difficulty or minting extra rewards',()=>{let p=ready();assert.equal(interact(p,'frontier','frontier','repeat').ok,false);p=win(beginEncounter(p,'frontier','frontier').profile).profile;const r=interact(p,'frontier','frontier','repeat');assert.ok(r.ok);assert.equal(r.encounter.enemyCount,80);assert.equal(r.encounter.difficulty,3);assert.ok(validate(r.profile));const won=win(r.profile);assert.ok(won.ok);assert.equal(won.loot.gold,800);assert.equal(won.profile.expedition.frontierWins,1);assert.equal(frontierStatus(won.profile).tier,2);assert.equal(resourceSummary(won.profile).levelCap,20)});
test('max farming supports 1000 trained troops without reducing active inventory or changing store caps',async()=>{const {buildProduction,productionLimit,CAMP}=await import('../src/expedition.js');let p=ready();p.expedition.player={x:CAMP.x,y:CAMP.y};p.gold=1e6;p.expedition.army={0:{trained:1000,merc:0,deployed:1000,level:1,skill:0}};for(let i=1;i<15;i++){const r=buildProduction(p,'farm');assert.ok(r.ok);p=r.profile}assert.ok(validate(p));assert.equal(resourceSummary(p).foodIncome,270);assert.equal(resourceSummary(p).foodUpkeep,250);assert.equal(buildProduction(p,'farm').ok,false);assert.equal(productionLimit('shop'),10)});

test('any completed lower frontier tier remains available for rebuilding after costly victories',()=>{const p=ready();p.expedition.frontierWins=7;const r=interact(p,'frontier','frontier','repeat-1');assert.ok(r.ok);assert.equal(r.encounter.enemyCount,80);assert.equal(r.encounter.difficulty,3);assert.ok(validate(r.profile));const won=win(r.profile);assert.equal(won.profile.expedition.frontierWins,7);assert.equal(won.loot.gold,800);assert.equal(interact(p,'frontier','frontier','repeat-8').ok,false);assert.equal(interact(p,'frontier','frontier','repeat-9').ok,false)});

test('tier six introduces firearms with a matching preview and preserves older pending armies',()=>{
 const p=ready();p.expedition.frontierWins=5;const r=beginEncounter(p,'frontier','frontier');assert.ok(r.ok);const e=r.encounter;
 assert.equal(e.enemyCount,800);assert.equal(e.difficulty,34);assert.equal(e.terrain,'plain');assert.ok(validate(r.profile));
 assert.deepEqual(encounterArmy(e),encounterArmy(frontierStatus(p)));
 assert.deepEqual(encounterArmy(e).map(({type,count})=>({type,count})),[{type:23,count:320},{type:22,count:160},{type:30,count:200},{type:31,count:120}]);
 const old=structuredClone(r.profile);delete old.expedition.pendingEncounter.frontierRoster;
 assert.ok(validate(old));
 const resumed=beginEncounter(old,'frontier','frontier');
 assert.deepEqual(encounterArmy(resumed.encounter).map(x=>x.type),[23,22,24,28,29]);
 old.expedition.pendingEncounter.frontierRoster=999;
 assert.equal(validate(old),false);
});

test('eighth victory completes the region and subsequent battles do not invent new tiers',()=>{
 let p=ready();p.expedition.frontierWins=7;p=beginEncounter(p,'frontier','frontier').profile;p=win(p).profile;
 assert.equal(p.expedition.frontierWins,8);assert.equal(frontierStatus(p).completed,true);
 const preview=interact(p,'frontier','frontier');assert.deepEqual(preview.event.choices,['repeat','leave']);
 p=beginEncounter(p,'frontier','frontier').profile;p=win(p).profile;assert.equal(p.expedition.frontierWins,8);assert.ok(validate(p));
 p=interact(p,'frontier','frontier','repeat-1').profile;p=win(p).profile;assert.equal(p.expedition.frontierWins,8);
 p.expedition.frontierWins=12;assert.ok(validate(p));p=beginEncounter(p,'frontier','frontier').profile;p=win(p).profile;assert.equal(p.expedition.frontierWins,12);assert.equal(frontierStatus(p).completed,true);
});
