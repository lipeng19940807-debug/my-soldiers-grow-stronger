import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const repo='/Users/lipeng1/Documents/Codex/2026-11-08/soldiers-battlefield/source',root=repo;
const load=f=>import(pathToFileURL(root+'/src/'+f));
const {fresh,UNITS}=await load('game.js'),{normalizeProfile}=await load('profile.js'),E=await load('expedition.js'),{FieldBattle}=await load('field-battle.js');
const {transactTree,treeHas}=await load('tree-progression.js'),{TREE_BY_ID}=await load('tree-data.js');
let p,mapTime,battleTime,logs,ledger;
function reset(){p=normalizeProfile(fresh());mapTime=0;battleTime=0;logs=[];ledger={gold:{spent:0,gained:0},food:{spent:0,gained:0},materials:{spent:0,gained:0},spirit:{spent:0,gained:0}};}
const summary=()=>({mapSeconds:mapTime,battleSeconds:battleTime,idealSimulatedSeconds:mapTime+battleTime,gold:p.gold,food:p.expedition.food,army:E.armySummary(p).total,rows:E.armySummary(p).rows.map(({type,count,level,skill})=>({type,count,level,skill})),xp:p.xp,materials:p.materials,spirit:p.spirit,day:p.expedition.day,forts:[...p.expedition.forts],frontierWins:p.expedition.frontierWins??0,tree:p.tree,production:p.expedition.production});
function tx(r){if(!r.ok)throw Error(r.message||r.reason);for(const k of Object.keys(ledger)){const a=k==='food'?p.expedition.food:(p[k]??0),b=k==='food'?r.profile.expedition.food:(r.profile[k]??0),delta=b-a;if(delta>=0)ledger[k].gained+=delta;else ledger[k].spent-=delta;}p=r.profile;return r;}
function fight(){const before=summary(),e=p.expedition.pendingEncounter,b=new FieldBattle({width:2400,height:1350,player:e.army,enemy:E.encounterArmy(e),playerCap:500,enemyCap:500,profile:p,terrain:e.terrain,seed:e.seed});const deployment={playerCap:b.playerCap,enemyCap:b.enemyCap,active:b.summary().active,reserve:b.summary().reserve};if(b.playerCap!==500||b.enemyCap!==500||deployment.active[0]!==Math.min(500,b.initial[0])||deployment.active[1]!==Math.min(500,b.initial[1]))throw Error('Independent deployment assertion failed');for(const y of [300,450,600])if(!b.deployCover(550,y))throw Error('cover');b.start();while(!b.result){b.useSkill('rally');b.useSkill('heal');b.advance(1/60)}const s=b.summary();battleTime+=s.time;const result=tx(E.settleEncounter(p,{id:e.id,result:s.result==='lose'?'loss':s.result,survivors:s.survivors}));logs.push({kind:'battle',id:e.targetId,encounterDifficulty:e.difficulty,tier:e.kind==='frontier'?E.FRONTIER.findIndex(f=>f.difficulty===e.difficulty)+1:null,before,seed:e.seed,deployment,result:s.result,initial:s.initial,dead:s.dead,survivors:s.survivors,battleSeconds:s.time,loot:result.loot,after:summary()});console.log(JSON.stringify({kind:'battle',id:e.targetId,tier:e.kind==='frontier'?E.FRONTIER.findIndex(f=>f.difficulty===e.difficulty)+1:null,result:s.result,initial:s.initial,deployment,dead:s.dead,gold:p.gold,food:p.expedition.food,army:E.armySummary(p).total}));return s.result==='win';}
function walk(t){for(let i=0;i<60000&&Math.hypot(p.expedition.player.x-t.x,p.expedition.player.y-t.y)>65;i++){tx(E.advanceWorld(p,1/60,{active:true,target:t}));mapTime+=1/60;if(p.expedition.pendingEncounter&&!fight())throw Error('Lost incidental patrol')}if(Math.hypot(p.expedition.player.x-t.x,p.expedition.player.y-t.y)>100)throw Error('Could not reach target');}
function camp(){walk(E.CAMP);tx(E.interact(p,'camp','camp'));}
function recruitAll(){let count=0,before=summary();while(E.recruitTraining(p,0).ok){tx(E.recruitTraining(p,0));count++}logs.push({kind:'training',count,before,after:summary()});}
function prepare(level,skill=0,keepGold=0){camp();const before=summary();for(let i=0;i<80&&p.expedition.army[0].level<level&&p.gold>=E.unitUpgradeCost(p,0)+keepGold;i++)tx(E.upgradeUnit(p,0));for(let i=0;i<10&&p.expedition.army[0].skill<skill&&p.gold>=E.skillUpgradeCost(p,0)+keepGold;i++)tx(E.upgradeSkill(p,0));logs.push({kind:'enhance',targetLevel:level,targetSkill:skill,before,after:summary()});recruitAll();}
function frontier(repeat){walk({x:1580,y:180});tx(E.interact(p,'frontier','frontier',repeat?'repeat-1':'fight'));return fight();}
function baseline(){reset();for(const id of ['event1','fort1','patrol1','event2','fort2','patrol2','event4','patrol3','fort3','frontier']){if(id.startsWith('fort')||['frontier','event1'].includes(id)){camp();recruitAll()}const t=E.getWorldEntities(p).find(x=>x.id===id);if(!t||t.alive===false||t.claimed)continue;walk(t);if(t.kind==='event'){const r=tx(E.interact(p,'event',id,'inspect'));tx(E.interact(p,'event',id,r.event.eventType==='ambush'?'fight':'claim'));if(p.expedition.pendingEncounter&&!fight())throw Error('Lost baseline')}else if(t.kind==='patrol'){if(p.expedition.patrols.find(x=>x.id===id).alive){tx(E.beginEncounter(p,'patrol',id));if(!fight())throw Error('Lost baseline')}}else{tx(E.beginEncounter(p,t.kind,id));if(!fight())throw Error('Lost baseline')}}return {profile:structuredClone(p),mapTime,battleTime,logs:structuredClone(logs)}}
function restore(s){p=structuredClone(s.profile);mapTime=s.mapTime;battleTime=s.battleTime;logs=structuredClone(s.logs);}

const outDir='/Users/lipeng1/Documents/Codex/2026-11-08/soldiers-battlefield/source/qa/full-game-audit/frontier';
const report={commit:execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(),sourceRoot:root,workingTreeStatus:execFileSync('git',['status','--short'],{cwd:repo,encoding:'utf8'}).trim(),sourceHashes:execFileSync('shasum',['-a','256','src/expedition.js','src/field-battle.js','src/tree-progression.js','src/tree-battle.js','src/field-healing.js'],{cwd:root,encoding:'utf8'}).trim(),createdAt:new Date().toISOString(),seed:7319,assumptions:['Engine-only deterministic continuation, not browser or human playtest. Default fresh resources and seed7319; no resource, unit, position or victory injection.','All movement at60Hz using actual pathing/patrol collision and real camp return. All combat at60Hz, three valid covers and rally/heal whenever ready including opening tick.','Map foreknowledge; no UI/render/thinking or human timing. Ideal simulated time is not player completion time.','Baseline first3 tiers replay the previously verified route, with3 total extra tier1 wins. All later research and level/skill/recruit actions use game transaction APIs and actual earned funds.','Fresh replay on dc63754 working tree with 2400x1350 field with explicit independent playerCap=500 and enemyCap=500. Original policy retained without optimization; current rules and balances apply. Tier6 is attempted after exactly4 post-tier5 tier3 repeats and spends leftover money on legal camp recruits. Later goals are lower than the old over-farmed route. Not an optimal route or full-product acceptance.'],milestones:[],logs:[]};
function checkpoint(name){report.last=summary();report.ledger=ledger;report.logs=logs;writeFileSync(outDir+'/route-results.json',JSON.stringify(report,null,2)+'\n');writeFileSync(outDir+'/state-'+name+'.json',JSON.stringify({profile:p,mapTime,battleTime,logs},null,2)+'\n');}
function costTx(name,fn){const before=summary();const r=tx(fn());const after=summary();logs.push({kind:name,cost:{gold:before.gold-after.gold,food:before.food-after.food,materials:before.materials-after.materials,spirit:before.spirit-after.spirit},before,after});return r;}
function learn(id){if(treeHas(p,id))return true;const n=TREE_BY_ID.get(id);for(const req of [...n.requires,...n.built])if(!learn(req))return false;const kind=n.lane==='B'?'build':n.lane==='U'?'recruit':'research';const occupied=Object.values(p.tree?.buildings??{}),slot=Array.from({length:16},(_,i)=>i).find(i=>!occupied.includes(i));const r=transactTree(p,{id,kind,...(kind==='build'?{slot}:{})});if(!r.ok)return false;costTx('research-'+id,()=>r);return true;}
function trainTo(type,target){const a=E.armySummary(p),have=a.rows.find(a=>a.type===type)?.count??0;const cost=E.trainingCost(type,1,p),n=Math.max(0,Math.min(target-have,E.WORLD.armyCap-a.total,Math.floor(p.gold/cost.gold),Math.floor(p.expedition.food/2)));if(n)costTx('training-'+type+'x'+n,()=>E.recruitTraining(p,type,n));return n;}
function upTo(type,level,skill=1){let n=0;while((p.expedition.army[type]?.level??80)<level&&E.upgradeUnit(p,type).ok){costTx('level-'+type,()=>E.upgradeUnit(p,type));n++;}while((p.expedition.army[type]?.skill??10)<skill&&E.upgradeSkill(p,type).ok)costTx('skill-'+type,()=>E.upgradeSkill(p,type));return n;}
function trainArmyTo(total){return trainTo(0,Math.max(0,total-(E.armySummary(p).total-(p.expedition.army[0]?.trained??0))));}
function prepareLong(goalLevel,goalArmy){camp();trainArmyTo(Math.min(400,goalArmy));learn('T24');learn('T22');upTo(0,goalLevel,3);trainArmyTo(goalArmy);logs.push({kind:'long-prepare',goalLevel,goalArmy,after:summary()});}
function battleTier(repeatTier=null){walk({x:1580,y:180});tx(E.interact(p,'frontier','frontier',repeatTier?'repeat-'+repeatTier:'fight'));return fight();}
function prepareMixed(g){
 camp();trainTo(0,400);for(const id of ['X24','X15','X09','U15','U16'])learn(id);
 trainTo(29,20);trainTo(28,40);
 upTo(29,Math.min(10,g.healLevel),1);upTo(28,Math.min(10,g.flyLevel),1);
 upTo(0,g.clubLevel,3);upTo(29,g.healLevel,3);upTo(28,g.flyLevel,3);
 trainTo(0,g.clubs);trainTo(29,g.healers);trainTo(28,g.flyers);
 logs.push({kind:'mixed-prepare',goals:g,after:summary()});
 return [[0,g.clubs,g.clubLevel],[28,g.flyers,g.flyLevel],[29,g.healers,g.healLevel]].every(([t,n,l])=>{const a=p.expedition.army[t];return a&&a.trained+a.merc>=n&&a.level>=l&&a.skill>=3});
}

function remember(tier,extra){const b=logs.filter(l=>l.kind==='battle'&&l.id==='frontier'&&l.tier===tier).at(-1);const repeats=logs.filter(l=>l.kind==='battle'&&l.id.startsWith('frontier-repeat')).length;report.milestones.push({tier,extra,before:b.before,after:b.after,loss:b.dead[0],cumulativeRepeatWins:repeats,ledger:structuredClone(ledger)});checkpoint('tier'+tier);console.log(JSON.stringify({tier,repeats,armyBefore:b.initial[0],dead:b.dead,rows:b.before.rows,gold:b.after.gold,food:b.after.food,ledger}));}

try{
 baseline();remember(1,'First frontier after three forts.');
 for(let i=0;i<2;i++){prepare(5,1,400);if(!frontier(true))throw Error('Early tier1 repeat failed');}
 prepare(5,1,400);if(!frontier(false))throw Error('Tier2 failed');remember(2,'Two additional tier1 wins.');
 prepare(5,1,400);if(!frontier(true))throw Error('Extra tier1 failed');prepare(5,1,400);if(!frontier(false))throw Error('Tier3 failed');remember(3,'One more tier1 win.');prepare(5,1,400);
 for(const [tier,goalLevel,goalArmy]of [[4,16,500],[5,24,650]]){
  let repeats=0;while(true){prepareLong(goalLevel,goalArmy);if(E.armySummary(p).total>=goalArmy&&p.expedition.army[0].level>=goalLevel)break;if(++repeats>10)throw Error('Early longline repeat budget');if(!battleTier(3))throw Error('Tier3 farming lost');}
  if(!battleTier())throw Error('Tier'+tier+' failed');remember(tier,`${repeats} additional tier3 wins.`);
 }
 checkpoint('before-transition');
 const transition={clubs:450,clubLevel:30,flyers:150,flyLevel:20,healers:60,healLevel:15};
 for(let i=0;i<4;i++){prepareMixed(transition);if(!battleTier(3))throw Error('Transition tier3 farming failed');}
 prepareMixed(transition);recruitAll();checkpoint('ready-tier6');
 if(!battleTier())throw Error('Tier6 failed after4 transition repeats');remember(6,'4 additional tier3 wins; leftover earned gold spent on camp recruits.');
 const targets={7:{clubs:450,clubLevel:40,flyers:300,flyLevel:34,healers:150,healLevel:30},8:{clubs:450,clubLevel:55,flyers:300,flyLevel:50,healers:200,healLevel:45}};
 for(let tier=7;tier<=8;tier++){
  let repeats=0;while(!prepareMixed(targets[tier])){if(++repeats>8)throw Error('Advanced repeat budget8 for tier'+tier);if(!battleTier(tier===7?5:6))throw Error('Advanced farming failed for tier'+tier);}
  checkpoint('ready-tier'+tier);if(!battleTier())throw Error('Tier'+tier+' failed');remember(tier,`${repeats} additional tier${tier===7?5:6} wins.`);
 }
 report.ok=true;
}catch(e){report.ok=false;report.error=e.stack;}
report.finishedAt=new Date().toISOString();checkpoint('final');console.log(JSON.stringify({ok:report.ok,error:report.error,ledger,output:outDir+'/route-results.json'}));
