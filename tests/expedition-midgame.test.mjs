import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {normalizeProfile} from '../src/profile.js';
import {FORTS,beginEncounter,encounterArmy,frontierStatus,interact,settleEncounter,buildProduction} from '../src/expedition.js';
import {treeHas,transactTree} from '../src/tree-progression.js';
import {TREE_BY_ID} from '../src/tree-data.js';
import {expeditionCampEra} from '../src/expedition-camp.js';
import {expeditionResearchTarget} from '../src/expedition-research.js';
import {savedBattleReport} from '../src/expedition-report.js';
import {earnedVeteranMedals} from '../src/expedition-veterans.js';
import {frontierIntel} from '../src/frontier-intel.js';
import {frontierBriefingMarkup} from '../src/frontier-briefing.js';
import {armyMarkup} from '../src/expedition-army-ui.js';
import {campMarkup,resultMarkup} from '../src/expedition-panels.js';
import {validate} from '../src/save.js';

function pursue(profile,id){
 if(treeHas(profile,id))return profile;
 const node=TREE_BY_ID.get(id);
 for(const req of [...node.requires,...node.built])profile=pursue(profile,req);
 const result=transactTree(profile,{id,kind:node.lane==='B'?'build':node.lane==='U'?'recruit':'research',slot:Object.keys(profile.tree.buildings).length});
 assert.ok(result.ok,id);
 return result.profile;
}

const supplied=()=>({...normalizeProfile(fresh()),gold:100000,materials:100000,spirit:100000});
function frontierAt(wins){
 const profile=normalizeProfile(fresh());
 profile.expedition.forts=FORTS.map(f=>f.id);
 profile.expedition.player={x:FORTS[2].x,y:FORTS[2].y};
 profile.expedition.frontierWins=wins;
 return profile;
}

test('frontier sixth to eighth tier previews, repeat starts, and new encounters share exact companies and tactics',()=>{
 for(const [tier,types,tactics] of [
  [6,[30,31],['handgun-reload','grenade-cover']],
  [7,[32,33],['flame-warning','gold-protection']],
  [8,[30,31,32,33],['handgun-reload','grenade-cover','flame-warning','gold-protection']],
 ]){
  const profile=frontierAt(tier-1),preview=frontierStatus(profile),battle=beginEncounter(profile,'frontier','frontier');
  assert.ok(battle.ok);
  const companies=encounterArmy(battle.encounter);
  assert.deepEqual(companies,encounterArmy(preview));
  assert.deepEqual(companies.filter(r=>r.type>=30).map(r=>r.type).sort(),types);
  assert.equal(companies.reduce((sum,row)=>sum+row.count,0),preview.enemyCount);
  const intel=frontierIntel(profile,preview),markup=frontierBriefingMarkup(profile,preview);
  assert.match(markup,new RegExp(preview.companyName));
  for(const id of tactics){
   const fact=intel.facts.find(row=>row.id===id);
   assert.ok(fact?.advice,id);
   assert.ok(markup.includes(fact.title));
  }
  const repeat=interact(frontierAt(tier),'frontier','frontier','repeat-'+tier);
  assert.ok(repeat.ok);
  assert.deepEqual(encounterArmy(repeat.encounter),companies);
 }
});

test('camp advances through actual research while the building row and production track completed transactions',()=>{
 let profile=supplied();
 assert.equal(expeditionCampEra(profile).art,'wood');
 for(const [id,art] of [['T07','stone'],['T13','bronze'],['T19','iron'],['T25','fire']]){
  profile=pursue(profile,id);
  assert.equal(expeditionCampEra(profile).art,art);
  assert.match(campMarkup(profile),new RegExp('camp-'+art+'\\.jpg'));
 }
 const before=expeditionCampEra(profile);
 profile=pursue(profile,'B17');
 profile=buildProduction(profile,'shop').profile;
 const after=expeditionCampEra(profile);
 assert.equal(after.art,'fire');
 assert.equal(after.buildings,before.buildings+1);
 assert.equal(after.productionSites,before.productionSites+1);
 assert.equal(after.recentBuildings.at(-1).id,'B17');
 assert.match(campMarkup(profile),/data-camp-building="B17"/);
});

test('research target resolves achievable prerequisites, displays a shortage, and moves on after a complete pair',()=>{
 let profile=pursue(pursue(supplied(),'T26'),'X25');
 const before=structuredClone(profile);
 const target=expeditionResearchTarget(profile);
 assert.equal(target.pair.id,'firearm');
 assert.equal(target.node.id,'X26');
 assert.equal(target.state,'ready');
 assert.deepEqual(profile,before);
 const poor=expeditionResearchTarget({...profile,gold:0,materials:0,spirit:0});
 assert.equal(poor.state,'poor');
 assert.ok(poor.missingResources.length);
 profile=pursue(profile,'X26');
 const next=expeditionResearchTarget(profile);
 assert.notEqual(next?.pair?.id,'firearm');
 assert.ok(next.node.requires.every(id=>treeHas(profile,id)));
});

test('veteran medals are awarded only to deployed types participating in a durable win',()=>{
 const profile=frontierAt(0);
 assert.match(armyMarkup(profile,0,false),/title="参战胜利">胜场 0\/25/);
 profile.expedition.army[0].veteran={wins:99,flawless:4};
 profile.expedition.army[1].veteran={wins:4,flawless:4};
 const pending=beginEncounter(profile,'frontier','frontier').profile;
 const battle=pending.expedition.pendingEncounter;
 const outcome={id:battle.id,result:'win',participatingTypes:[0,1],survivors:[
  {type:0,count:12},{type:1,count:5},{type:2,count:6},
 ]};
 const settled=settleEncounter(pending,outcome);
 assert.ok(settled.ok);
 assert.ok(validate(settled.profile));
 const army=settled.profile.expedition.army,report=savedBattleReport(settled.profile);
 assert.deepEqual(army[0].veteran,{wins:100,flawless:5});
 assert.deepEqual(army[1].veteran,{wins:5,flawless:4});
 assert.equal(army[2].veteran,undefined);
 assert.deepEqual(report.rows[0].veteran,army[0].veteran);
 assert.notEqual(report.rows[0].veteran,army[0].veteran);
 assert.deepEqual(earnedVeteranMedals(army[0].veteran).map(m=>m.name),['老兵','百战','精锐']);
 assert.match(armyMarkup(settled.profile,1,false),/data-medal="elite"/);
 assert.equal(report.rows[0].veteranXp,2);
 assert.equal(report.rows[1].veteranXp,2);
 assert.equal(report.rows[2].veteranXp,undefined);
 assert.match(resultMarkup(settled.profile),/百战／精锐加成 \+2/);
 assert.deepEqual(earnedVeteranMedals({wins:9,flawless:2}),[]);
 assert.deepEqual(earnedVeteranMedals({wins:10,flawless:2}).map(m=>m.id),['veteran']);
 assert.deepEqual(earnedVeteranMedals({wins:25,flawless:3}).map(m=>m.id),['veteran','hundred','elite']);
 const markup=resultMarkup(settled.profile);
 assert.match(markup,/百战/);
 assert.match(markup,/精锐/);
 assert.match(markup,/data-exp="research-target" data-node="[TX]\d{2}"/);
 assert.equal(settleEncounter(settled.profile,outcome).ok,false);
 for(const result of ['loss','retreat']){
  const stopped=settleEncounter(pending,{...outcome,result});
  assert.ok(stopped.ok);
  assert.deepEqual(stopped.profile.expedition.army[0].veteran,{wins:99,flawless:4});
  assert.equal(savedBattleReport(stopped.profile).rows[0].veteran,undefined);
 }
 const corrupt=structuredClone(settled.profile);
 corrupt.expedition.army[0].veteran.flawless=101;
 assert.equal(validate(corrupt),false);
});
