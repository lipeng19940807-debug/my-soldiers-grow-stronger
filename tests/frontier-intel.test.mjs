import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,UNITS} from '../src/game.js';
import {normalizeExpeditionProfile,encounterArmy,FRONTIER} from '../src/expedition.js';
import {frontierIntel,armyIntel,intelRole,enemyFieldAbility} from '../src/frontier-intel.js';
import {FieldBattle} from '../src/field-battle.js';
import {battleMarkup,updateBattleHud} from '../src/expedition-battle-ui.js';

const profile=()=>normalizeExpeditionProfile(fresh());
const encounter=(tier=7)=>({kind:'frontier',...FRONTIER[tier-1]});
const army=(type,n=1000,level=70)=>({[type]:{trained:n,merc:0,deployed:n,level,skill:0}});

test('all tiers use the battle encounterArmy source without frozen enemy composition',()=>{
 for(let tier=1;tier<=FRONTIER.length;tier++){
  const e=encounter(tier),intel=frontierIntel(profile(),e),expected=encounterArmy(e).filter(r=>r.count>0);
  assert.deepEqual(intel.enemy.roster.map(({type,count,level})=>({type,count,level})),expected);
  assert.equal(intel.enemy.total,e.enemyCount);
  assert.equal(Object.values(intel.enemy.roles).reduce((a,b)=>a+b,0),e.enemyCount);
  assert.equal(intel.tier,tier);
  const prior=tier>1?new Set(encounterArmy(encounter(tier-1)).map(r=>r.type)):new Set();
  assert.deepEqual(intel.newEnemyTypes.map(r=>r.type),tier>1?expected.filter(r=>!prior.has(r.type)).map(r=>r.type):[]);
 }
});

test('only deployed soldiers count before battle; pending encounter snapshot wins after entry',()=>{
 const p=profile();p.expedition.army=army(0,1000);p.expedition.army[0].deployed=100;
 const before=structuredClone(p),e=encounter();
 assert.equal(frontierIntel(p,e).player.total,100);
 const snapshot={...e,army:[{type:1,count:45,level:25},{type:6,count:5,level:10}]};
 const intel=frontierIntel(p,snapshot);
 assert.equal(intel.player.total,50);assert.equal(intel.player.roles.ranged,45);assert.equal(intel.player.roles.healing,5);
 assert.equal(frontierIntel(p,snapshot,{playerRows:[{type:2,count:9,level:12}]}).player.total,9);
 assert.deepEqual(p,before);
});

test('frontline/remote/healing roles stay disjoint and iron spear is a frontline role',()=>{
 assert.equal(intelRole(26),'frontline');assert.equal(intelRole(28),'ranged');assert.equal(intelRole(29),'healing');
 assert.equal(intelRole(6),'healing');assert.equal(intelRole(17),'healing');assert.equal(intelRole(-1),null);
 const rows=UNITS.map((_,type)=>({type,count:10,level:8})),intel=armyIntel(rows);
 assert.equal(Object.values(intel.roles).reduce((a,b)=>a+b,0),rows.length*10);
 assert.equal(intel.averageLevel,8);assert.equal(intel.roles.healing,30);
});

test('facts explain actual pure-frontline, support and flight composition without win promises',()=>{
 const p=profile();p.expedition.army=army(0);
 const intel=frontierIntel(p,encounter());
 assert.ok(intel.facts.some(f=>f.id==='all-frontline'));assert.ok(intel.facts.some(f=>f.id==='no-healing'));
 assert.ok(intel.facts.some(f=>f.id==='flying-swords'));assert.ok(intel.facts.some(f=>f.id==='enemy-healing'));
 assert.ok(!intel.facts.some(f=>f.id==='lower-level'));
 assert.doesNotMatch(JSON.stringify(intel.facts),/必胜|稳赢|胜率|必须.*御剑/);
 const low=frontierIntel(p,{kind:'patrol',enemyCount:12,difficulty:1});
 assert.ok(!low.facts.some(f=>f.id==='flying-swords'||f.id==='enemy-healing'));
});

test('healing-share and level facts are based on weighted actual counts; empty rosters are safe',()=>{
 const p=profile(),rows=[{type:0,count:60,level:10},{type:29,count:40,level:20}];
 const intel=frontierIntel(p,encounter(),{playerRows:rows});
 assert.equal(intel.player.averageLevel,14);assert.equal(intel.player.percentages.healing,40);
 assert.ok(intel.facts.some(f=>f.id==='healing-share'));assert.ok(!intel.facts.some(f=>f.id==='no-healing'));
 const empty=frontierIntel(p,encounter(),{playerRows:[]});
 assert.equal(empty.player.total,0);assert.equal(empty.player.averageLevel,0);assert.deepEqual(empty.player.percentages,{frontline:0,ranged:0,healing:0});
 assert.equal(empty.facts[0].id,'empty-army');assert.doesNotMatch(JSON.stringify(empty),/NaN|Infinity/);
});

test('enemy intel describes innate actions without player research bonuses',()=>{
 assert.match(enemyFieldAbility(23),/换位/);assert.match(enemyFieldAbility(21),/短冲.*支援/);
 assert.match(enemyFieldAbility(25),/护气/);assert.match(enemyFieldAbility(27),/冲锋后回队/);
 assert.match(enemyFieldAbility(22),/格挡/);assert.match(enemyFieldAbility(24),/护盾/);
 assert.match(enemyFieldAbility(28),/无视低掩体/);assert.match(enemyFieldAbility(29),/治疗.*护气/);
});

test('battle preparation has collapsed real intel; active battle keeps the field unobstructed',()=>{
 const p=profile(),e=encounter(),player=[{type:0,count:1000,level:70}];
 const battle=new FieldBattle({profile:p,player,enemy:encounterArmy(e),initialCap:500});
 const deploy=battleMarkup({battle,mode:'deploy',encounter:e});
 assert.match(deploy,/<details class="exp-battle-intel">/);assert.doesNotMatch(deploy,/<details[^>]+open/);
 for(const row of encounterArmy(e))assert.ok(deploy.includes(UNITS[row.type].name));
 assert.match(deploy,/开始战斗/);assert.match(deploy,/治疗 0/);
 battle.start();assert.doesNotMatch(battleMarkup({battle,mode:'battle',encounter:e}),/exp-battle-intel/);
});

test('cooldown progress uses the battle actual skill cooldown including B04 at 24 seconds',()=>{
 const styles={},nodes={};
 for(const kind of ['rally','heal'])nodes[`[data-exp="skill-${kind}"]`]={style:{setProperty:(key,value)=>{styles[kind]=value}}};
 const root={querySelector:s=>nodes[s]||null};
 const battle={phase:'battle',cooldowns:{rally:11,heal:12},covers:[],summary:()=>({active:[1,1],reserve:[0,0],dead:[0,0],time:1}),skillCooldown:k=>k==='heal'?24:22};
 updateBattleHud(root,battle);
 assert.equal(styles.heal,'50%');assert.equal(styles.rally,'50%');
 assert.equal(nodes['[data-exp="skill-heal"]'].textContent,'治疗 · 12s');
});
