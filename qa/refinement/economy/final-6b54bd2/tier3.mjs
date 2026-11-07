import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const root='/Users/lipeng1/Documents/Codex/2026-11-07/soldiers-world-feedback/source';
const load=f=>import(pathToFileURL(root+'/src/'+f));
const {fresh}=await load('game.js'),{normalizeProfile}=await load('profile.js'),E=await load('expedition.js'),{FieldBattle}=await load('field-battle.js');
let p,mapTime,battleTime,logs;
function reset(){p=normalizeProfile(fresh());mapTime=0;battleTime=0;logs=[];}
const summary=()=>({mapSeconds:mapTime,battleSeconds:battleTime,idealSimulatedSeconds:mapTime+battleTime,gold:p.gold,food:p.expedition.food,army:E.armySummary(p).total,rows:E.armySummary(p).rows.map(({type,count,level,skill})=>({type,count,level,skill})),xp:p.xp,materials:p.materials,spirit:p.spirit,day:p.expedition.day,forts:[...p.expedition.forts],frontierWins:p.expedition.frontierWins??0});
function tx(r){if(!r.ok)throw Error(r.message||r.reason);p=r.profile;return r;}
function fight(){const e=p.expedition.pendingEncounter,b=new FieldBattle({player:e.army,enemy:E.encounterArmy(e),initialCap:500,profile:p,terrain:e.terrain,seed:e.seed});for(const y of [300,450,600])if(!b.deployCover(550,y))throw Error('cover');b.start();while(!b.result){b.useSkill('rally');b.useSkill('heal');b.advance(1/60)}const s=b.summary();battleTime+=s.time;const result=tx(E.settleEncounter(p,{id:e.id,result:s.result==='lose'?'loss':s.result,survivors:s.survivors}));logs.push({kind:'battle',id:e.targetId,seed:e.seed,result:s.result,initial:s.initial,dead:s.dead,survivors:s.survivors,battleSeconds:s.time,loot:result.loot,after:summary()});return s.result==='win';}
function walk(t){for(let i=0;i<60000&&Math.hypot(p.expedition.player.x-t.x,p.expedition.player.y-t.y)>65;i++){tx(E.advanceWorld(p,1/60,{active:true,target:t}));mapTime+=1/60;if(p.expedition.pendingEncounter&&!fight())throw Error('Lost incidental patrol')}if(Math.hypot(p.expedition.player.x-t.x,p.expedition.player.y-t.y)>100)throw Error('Could not reach target');}
function camp(){walk(E.CAMP);tx(E.interact(p,'camp','camp'));}
function recruitAll(){let count=0,before=summary();while(E.recruitTraining(p,0).ok){tx(E.recruitTraining(p,0));count++}logs.push({kind:'training',count,before,after:summary()});}
function prepare(level,skill=0,keepGold=0){camp();const before=summary();for(let i=0;i<80&&p.expedition.army[0].level<level&&p.gold>=E.unitUpgradeCost(p,0)+keepGold;i++)tx(E.upgradeUnit(p,0));for(let i=0;i<10&&p.expedition.army[0].skill<skill&&p.gold>=E.skillUpgradeCost(p,0)+keepGold;i++)tx(E.upgradeSkill(p,0));logs.push({kind:'enhance',targetLevel:level,targetSkill:skill,before,after:summary()});recruitAll();}
function frontier(repeat){walk({x:1580,y:180});tx(E.interact(p,'frontier','frontier',repeat?'repeat-1':'fight'));return fight();}
function baseline(){reset();for(const id of ['event1','fort1','patrol1','event2','fort2','patrol2','event4','patrol3','fort3','frontier']){if(id.startsWith('fort')||['frontier','event1'].includes(id)){camp();recruitAll()}const t=E.getWorldEntities(p).find(x=>x.id===id);if(!t||t.alive===false||t.claimed)continue;walk(t);if(t.kind==='event'){const r=tx(E.interact(p,'event',id,'inspect'));tx(E.interact(p,'event',id,r.event.eventType==='ambush'?'fight':'claim'));if(p.expedition.pendingEncounter&&!fight())throw Error('Lost baseline')}else if(t.kind==='patrol'){if(p.expedition.patrols.find(x=>x.id===id).alive){tx(E.beginEncounter(p,'patrol',id));if(!fight())throw Error('Lost baseline')}}else{tx(E.beginEncounter(p,t.kind,id));if(!fight())throw Error('Lost baseline')}}return {profile:structuredClone(p),mapTime,battleTime,logs:structuredClone(logs)}}
function restore(s){p=structuredClone(s.profile);mapTime=s.mapTime;battleTime=s.battleTime;logs=structuredClone(s.logs);}

const start=baseline();
const report={commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),sourceRoot:root,workingTreeStatus:execFileSync('git',['status','--short'],{cwd:root,encoding:'utf8'}).trim(),expeditionSha256:execFileSync('shasum',['-a','256','src/expedition.js'],{cwd:root,encoding:'utf8'}).trim(),createdAt:new Date().toISOString(),seed:7319,assumptions:['Fresh default seed7319; no resource/unit/position/victory injection. Each strategy branches from a legally earned snapshot.','All map and battle steps1/60; rally/heal immediately whenever ready, three fixed covers x550/y300,450,600; no tactical rally movement.','Map foreknowledge; simulated time excludes actual UI, rendering, human thinking and pauses; not player completion time.','Only type0 unit level and skill upgrades. No research, production, legacy upgrades, mercenaries or idle income waiting.','Two additional first-tier wins before stage2; after stage2 add 0–3 first-tier wins then attempt stage3. Bounded fixed policy, not minimum-repeat proof.'],baseline:summary(),scenarios:[]};
for(const level of [1,3,5,7])for(const extraRepeats of [0,1,2,3]){
 restore(start);const s={targetLevel:level,repeatsBeforeTier2:2,extraTier1RepeatsBeforeTier3:extraRepeats};
 try{
  for(let i=0;i<2;i++){prepare(level,level===1?0:1,400);if(!frontier(true))throw Error('Lost tier1');}
  prepare(level,level===1?0:1,400);s.beforeTier2=summary();if(!frontier(false))throw Error('Lost tier2');s.afterTier2=summary();
  for(let i=0;i<extraRepeats;i++){prepare(level,level===1?0:1,400);if(!frontier(true))throw Error('Lost later tier1');}
  prepare(level,level===1?0:1,400);s.beforeTier3=summary();s.tier3Won=frontier(false);s.afterTier3=summary();
  if(s.tier3Won){prepare(level,level===1?0:1,400);s.afterTier3Resupply=summary();}
  s.ok=true;
 }catch(e){s.ok=false;s.error=e.stack;s.after=summary();}
 s.logs=logs;report.scenarios.push(s);console.log(JSON.stringify({level,extraRepeats,beforeTier2:s.beforeTier2?.army,afterTier2:s.afterTier2?.army,beforeTier3:s.beforeTier3?.army,tier3Won:s.tier3Won,afterTier3:s.afterTier3,afterResupply:s.afterTier3Resupply,error:s.error}));
}
const output='/tmp/soldier-natural-60hz-20261107/final-6b54bd2/tier3-results.json';writeFileSync(output,JSON.stringify(report,null,2)+'\n');console.log(output);
