import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {validate} from '../src/save.js';
import {FORTS,beginEncounter,settleEncounter,normalizeExpeditionProfile,encounterArmy} from '../src/expedition.js';
import {NORTH,northComplete} from '../src/region-north.js';
import {frontierIntel} from '../src/frontier-intel.js';
import {FieldBattle} from '../src/field-battle.js';
import {unitCombatPower} from '../src/field-power.js';
import {treeTick} from '../src/tree-battle.js';

function beginFort(target,flanks=[]) {
 const p=normalizeExpeditionProfile(fresh());
 if(target.id.startsWith('north')) {
  p.expedition.currentRegion='north';
  p.expedition.forts=FORTS.map(f=>f.id);
  for(const flank of flanks)p.expedition.north=northComplete(p.expedition.north,'fort',flank);
  p.expedition.north.player={x:target.x,y:target.y};
 } else p.expedition.player={x:target.x,y:target.y};
 const opened=beginEncounter(p,'fort',target.id);
 assert.ok(opened.ok,opened.message);
 return opened.profile;
}

test('each actual fort encounter deploys exactly its advertised companies, including flank cuts',()=>{
 const formations=[[0,1],[2,18,1],[14,20,23],[23,26,24],[14,5,20,17],[26,23,29,27,28]];
 for(const [i,target] of [...FORTS,...NORTH.forts,NORTH.boss].entries()) {
  const p=beginFort(target),e=p.expedition.pendingEncounter,rows=encounterArmy(e);
  assert.deepEqual(rows.map(r=>r.type),formations[i]);
  assert.equal(rows.reduce((n,r)=>n+r.count,0),target.enemyCount);
  assert.deepEqual(frontierIntel(p,e).enemy.roster.map(({type,count,level})=>({type,count,level})),rows);
 }
 const full=encounterArmy(beginFort(NORTH.boss).expedition.pendingEncounter);
 for(const cleared of [1,2]){
  const p=beginFort(NORTH.boss,NORTH.forts.slice(0,cleared).map(f=>f.id));
  const e=p.expedition.pendingEncounter,rows=encounterArmy(e);
  for(const {type,count} of full)assert.equal(rows.find(r=>r.type===type)?.count??0,count-([27,28].includes(type)?30*cleared:0));
  assert.match(frontierIntel(p,e).facts.find(f=>f.id==='cut-flanks').fact,new RegExp(String(30*cleared)));
 }
});

test('old pending forts retain actual formations and settle without rewriting the original profile',()=>{
 for(const [target,flanks,oldCount] of [...FORTS.map(f=>[f,[],f.enemyCount]),
  [NORTH.forts[0],[],105],[NORTH.forts[1],[],175],
  ...[0,1,2].map(n=>[NORTH.boss,NORTH.forts.slice(0,n).map(f=>f.id),300-60*n])]) {
  const p=beginFort(target,flanks),e=p.expedition.pendingEncounter;
  if(e.region==='north')e.contentVersion=1;else delete e.contentVersion;
  e.enemyCount=oldCount;
  assert.ok(validate(p));
  const bad=structuredClone(p);
  bad.expedition.pendingEncounter.enemyCount++;
  assert.equal(validate(bad),false);
  const resumed=beginEncounter(p,'fort',target.id);
  assert.deepEqual(resumed.encounter,e);
  const army=encounterArmy(resumed.encounter);
  assert.deepEqual(army.map(r=>r.type),[0,1,2]);
  assert.equal(army.reduce((s,r)=>s+r.count,0),oldCount);
  const done=settleEncounter(resumed.profile,{id:e.id,result:'win',survivors:e.army});
  assert.ok(done.ok,done.message);
  assert.ok(validate(done.profile));
  assert.equal(done.profile.expedition.lastSettlement.report.enemyCount,oldCount);
  assert.deepEqual(p.expedition.pendingEncounter,e);
 }
});

test('enemy shield swaps, rescue dash, talisman and cavalry reform use the enemy side without player research',()=>{
 const enemy=[2,21,23,25,27].map(type=>({type,count:1}));
 const b=new FieldBattle({player:[{type:2,count:1}],enemy,
  profile:{tree:{buildings:{},learned:['X05','X07','X10','X16','X17'],recruited:[]}}});
 const units=Object.fromEntries(b.units.filter(u=>u.side).map(u=>[u.type,u]));
 const friendly=b.units.find(u=>!u.side);
 for(const u of b.units)Object.assign(u,{x:510,y:450});
 Object.assign(units[2],{x:530,guard:1,tactic:'retreat',lastThreat:8});
 Object.assign(units[21],{x:625});
 Object.assign(units[27],{treeCharged:true});
 Object.assign(friendly,{x:520,guard:1,tactic:'retreat',lastThreat:8});
 b.time=8;b.updateTargets();treeTick(b,.2);
 assert.equal(units[23].x,530);
 assert.equal(units[2].x,510);
 assert.equal(units[21].escortId,units[2].id);
 assert.equal(units[2].qiUntil,11);
 assert.equal(units[2].guard,1);
 assert.equal(units[27].waypoint.x,580);
 assert.equal(units[27].qiUntil,undefined);
 assert.equal(friendly.qiUntil,undefined);
 assert.equal(friendly.x,520);
});

test('healing, reach and splash increase estimated contribution at equal base hp and attack',()=>{
 const common={type:0,atk:10,rate:1,maxHp:120,range:24};
 const base=unitCombatPower(common);
 for(const type of [6,17,29,7,31,33])assert.ok(unitCombatPower({...common,type})>base);
 assert.ok(unitCombatPower({...common,ranged:true,range:200})>base);
});
