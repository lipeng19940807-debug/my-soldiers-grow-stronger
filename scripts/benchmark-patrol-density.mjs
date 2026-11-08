import {performance} from 'node:perf_hooks';
import {fresh} from '../src/game.js';
import {normalizeExpeditionProfile,beginEncounter,encounterArmy,settleEncounter,recruitTraining,upgradeUnit,armySummary,validateExpedition,advanceWorld} from '../src/expedition.js';
import {FieldBattle} from '../src/field-battle.js';
const results=[];
for(const investment of ['initial','train-six','upgrade-club'])for(const seed of [1,7,31,97,7319,9001]){
 let p=normalizeExpeditionProfile(fresh());p.expedition.seed=seed;
 if(investment==='train-six'){const r=recruitTraining(p,0,6);if(!r.ok)throw Error(r.message);p=r.profile;}
 if(investment==='upgrade-club'){const r=upgradeUnit(p,0);if(!r.ok)throw Error(r.message);p=r.profile;}
 const start={gold:p.gold,food:p.expedition.food,army:armySummary(p).total},fights=[];
 for(const id of ['scout1','scout2','fort1','scout3']){
  const target=id==='fort1'?{x:650,y:700}:p.expedition.patrols.find(x=>x.id===id);
  if(id==='scout3'){p.expedition.player={x:180,y:820};p=advanceWorld(p,.25,{active:true}).profile;}
  p.expedition.player={x:target.x,y:target.y};const r=beginEncounter(p,id==='fort1'?'fort':'patrol',id);if(!r.ok)throw Error(r.message);
  const b=r.encounter,battle=new FieldBattle({player:b.army,enemy:encounterArmy(b),profile:r.profile,playerCap:500,enemyCap:500,terrain:b.terrain,seed:b.seed});battle.start();
  while(!battle.result){battle.advance(1/30);if(battle.time>245)throw Error('Battle timeout');}
  const done=settleEncounter(r.profile,{id:b.id,result:battle.result==='lose'?'loss':battle.result,survivors:battle.summary().survivors});if(!done.ok)throw Error(done.message);p=done.profile;
  fights.push({id,result:battle.result,survivors:armySummary(p).total,loot:done.loot,seconds:+battle.time.toFixed(2)});
  if(battle.result!=='win')break;
 }
 if(!validateExpedition(p.expedition))throw Error('Invalid save');results.push({investment,seed,start,fights,end:{gold:p.gold,food:p.expedition.food,army:armySummary(p).total}});
}
const cpu=[];
for(const region of ['valley','north']){
 let p=normalizeExpeditionProfile(fresh());if(region==='north'){p.expedition.forts=['fort1','fort2','fort3'];p.expedition.currentRegion='north';}
 const times=[];for(let i=0;i<3600;i++){const now=performance.now();const r=advanceWorld(p,1/60,{active:true});times.push(performance.now()-now);if(!r.ok)throw Error(r.message);p=r.profile;}
 times.sort((a,b)=>a-b);cpu.push({region,steps:times.length,p50ms:times[1800],p95ms:times[3420],maxms:times.at(-1)});
}
console.log(JSON.stringify({scope:'18 sequential real FieldBattle probes using fresh gold/food and only affordable real purchases; survivors/resources carried forward, no skills or recovery, positions set at targets to isolate combat (NOT a natural travel/playthrough). CPU runs include six patrol slots, clone/validation/day accounting; no browser rendering or mobile GPU.',results,cpu},null,2));
