import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {normalizeProfile} from '../src/profile.js';
import {validate} from '../src/save.js';
import {advanceWorld,beginEncounter,createWorldStepper,expeditionCheckpoint,FORTS,getFog,settleEncounter,travelRegion} from '../src/expedition.js';
import {endCurrentDay,endDayRestriction} from '../src/expedition-clock.js';
import {savedBattleReport} from '../src/expedition-report.js';
import {resultMarkup} from '../src/expedition-panels.js';
import {battleMarkup} from '../src/expedition-battle-ui.js';
import {expeditionNodeEffect} from '../src/expedition-growth-effects.js';
import {TREE_BY_ID} from '../src/tree-data.js';
import {activeExpeditionSynergies,EXPEDITION_SYNERGIES} from '../src/expedition-synergies.js';
import {FieldBattle} from '../src/field-battle.js';
import {decideTactics} from '../src/field-tactics.js';
import {advanceObjectives,fieldAttackRange} from '../src/field-objectives.js';
import {treeStagger} from '../src/tree-battle.js';

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8,`${actual} != ${expected}`);
const row=(type,count=1)=>({type,count,level:1,skill:0});
function profile(learned=[],buildings=[]){
 const p=normalizeProfile(fresh());
 p.tree.learned=learned;
 p.tree.buildings=Object.fromEntries(buildings.map((id,i)=>[id,i]));
 return p;
}
function battle(p,player=[row(0)],enemy=[row(0)],options={}){
 const b=new FieldBattle({player,enemy,profile:p,...options});
 b.start();
 const order=[player,enemy].map(rows=>rows.map(row=>row.type));
 b.units.sort((a,c)=>a.side-c.side||order[a.side].indexOf(a.type)-order[c.side].indexOf(c.type));
 b.units.forEach((u,i)=>Object.assign(u,{x:u.side?640:500,y:450+i*2,clock:100,speed:50}));
 b.updateTargets();
 return b;
}
function fort(p=profile()){
 p.expedition.player={x:FORTS[0].x,y:FORTS[0].y};
 return beginEncounter(p,'fort','fort1');
}
function outcome(open,{result='win',counts=[12,6,6],points=1,zeroLossSquads=[4],types=[0]}={}){
 return {id:open.encounter.id,result,survivors:counts.map((count,type)=>({type,count,merc:0})),
  participatingTypes:types,tactics:{controlledObjectives:points,zeroLossSquads}};
}

test('victory settles stacking honors, capped loot and real XP once in the same save',()=>{
 const p=profile();
 p.expedition.army[0].battleXp=20;
 p.materials=1e9-31;
 const open=fort(p),data=outcome(open);
 const result=settleEncounter(open.profile,data);
 assert.ok(result.ok,result.message);
 assert.deepEqual(result.loot,{gold:100,food:46,xp:45,materials:31,spirit:13});
 const report=savedBattleReport(result.profile);
 assert.deepEqual(report.honors,{awards:['elite','objective'],controlledObjectives:1,zeroLossSquads:[4],
  bonusLoot:{food:6,materials:1,spirit:1}});
 assert.equal(report.rows[0].battleXpGained,21);
 assert.equal(result.profile.expedition.army[0].level,2);
 assert.equal(result.profile.expedition.army[1].battleXp,undefined);
 assert.ok(validate(JSON.parse(JSON.stringify(result.profile))));
 assert.equal(settleEncounter(result.profile,data).ok,false);
 assert.ok(!result.profile.expedition.pendingEncounter);
 assert.equal(open.profile.expedition.army[0].battleXp,20);
 assert.match(resultMarkup(result.profile),/精锐保全.*实战经验 \+35%/s);
 const malformed=structuredClone(result.profile);
 malformed.expedition.lastSettlement.report.honors.awards.push('steady');
 assert.equal(validate(malformed),false);
});
test('honor survival boundaries, weak patrol exclusion, loss, retreat and legacy receipts',()=>{
 for(const [counts,award] of [[[12,6,3],'elite'],[[12,6,2],'steady'],[[12,5,0],'steady'],[[12,4,0],null]]){
  const open=fort();
  const r=settleEncounter(open.profile,outcome(open,{counts,points:0,zeroLossSquads:[]}));
  assert.ok(r.ok,r.message);
  assert.equal(savedBattleReport(r.profile).honors?.awards[0]??null,award);
 }
 const weak=profile();weak.expedition.player={x:420,y:590};
 const first=beginEncounter(weak,'patrol','scout1');
 const report=savedBattleReport(settleEncounter(first.profile,outcome(first)).profile);
 assert.deepEqual(report.honors.awards,['objective']);
 for(const result of ['loss','retreat']){
  const open=fort(),r=settleEncounter(open.profile,outcome(open,{result}));
  assert.ok(r.ok,r.message);
  assert.equal(savedBattleReport(r.profile).honors,undefined);
  assert.equal(savedBattleReport(r.profile).rows[0].battleXpGained,result==='loss'?4:undefined);
 }
 const open=fort(),legacy=outcome(open);
 delete legacy.tactics;
 const r=settleEncounter(open.profile,legacy);
 assert.ok(validate(r.profile));
 assert.equal(savedBattleReport(r.profile).honors,undefined);
 assert.equal(savedBattleReport(r.profile).rows[0].battleXpGained,14);
});
test('tactical summary counts real flags and never marks a squad with a casualty as zero-loss',()=>{
 const b=new FieldBattle({player:[row(0,5)],enemy:[row(0)]});
 const slots=Array(9).fill(null);
 slots[1]={type:0,count:2};slots[5]={type:0,count:2};
 assert.ok(b.deployFormation(slots));b.start();
 b.objectives[0].owner=0;
 b.units.find(u=>u.squad===1).hp=0;
 b.step(1/60);
 const s=b.summary({tactics:true});
 assert.deepEqual(s.zeroLossSquads,[5]);
 assert.equal(s.controlledObjectives,1);
 close(s.survivalRate,.8);
});
test('all four synergies require both halves and all 12 upgrades describe their real effects',()=>{
 const ids=['T04','X04','B03','T10','X08','B07','T17','X14','B12','T21','T23','B19'];
 for(const id of ids)assert.doesNotMatch(expeditionNodeEffect(TREE_BY_ID.get(id)),/^作为后续|^建成后满足/);
 for(const entry of EXPEDITION_SYNERGIES){
  assert.deepEqual(activeExpeditionSynergies(profile(entry.nodes.slice(0,1))),[]);
  assert.deepEqual(activeExpeditionSynergies(profile(entry.nodes)).map(v=>v.id),[entry.id]);
 }
 const all=profile(EXPEDITION_SYNERGIES.flatMap(v=>v.nodes));
 const b=new FieldBattle({profile:all,player:[row(0)],enemy:[row(0)]});
 const html=battleMarkup({battle:b});
 for(const {name} of EXPEDITION_SYNERGIES)assert.ok(html.includes(name));
});
test('rally ward, improved rally cooldown, healing cleanse and shield repair are friendly-only',()=>{
 const b=battle(profile(['X04','T16','X15'],['B12','B19']),[row(23),row(29)],[row(23)]);
 const [shield,medic,enemy]=b.units;
 shield.hp-=75;shield.guard=20;shield.stagger=.4;enemy.guard=10;enemy.stagger=.4;
 assert.equal(b.useSkill('rally'),true);
 assert.equal(shield.qiUntil,2.5);
 assert.equal(b.cooldowns.rally,19);
 assert.equal(enemy.qiUntil,undefined);
 let hp=medic.hp;
 b.hit(enemy,medic);
 close(hp-medic.hp,enemy.atk*.78);
 assert.equal(b.useSkill('heal'),true);
 assert.equal(shield.stagger,0);
 assert.equal(enemy.stagger,.4);
 assert.equal(enemy.guard,10);
 close(shield.guard,20+shield.guardMax*.12);
 assert.equal(shield.qiUntil,2.5);
 b.time=3;medic.clock=0;shield.hp-=50;b.updateTargets();
 const guard=shield.guard;
 assert.equal(b.support(medic),true);
 close(shield.guard,guard+shield.guardMax*.12);
 assert.equal(shield.qiUntil,5);
});
test('upgraded cover, B07 kite, first rescue ward, and arrived guard-line stagger apply on the field',()=>{
 const b=battle(profile(['T10','T21','X14'],['B07']),[row(18),row(1),row(0)],[row(1),row(0)]);
 const [spear,archer,wounded,foeBow,foe]=b.units;
 Object.assign(spear,{x:500,y:400,squad:2});
 b.squadOrders.set(2,{kind:'hold',x:500,y:400});
 close(treeStagger(b,spear,.5),.45);
 spear.walking=true;close(treeStagger(b,spear,.5),.5);spear.walking=false;
 Object.assign(foeBow,{x:650,y:400,atk:20});
 b.covers=[{id:0,x:540,y:400,hp:100,maxHp:100,owner:0}];
 b.hit(foeBow,spear);close(b.covers[0].hp,89);close(spear.maxHp-spear.hp,9);
 b.covers[0].owner=1;b.hit(foeBow,spear);close(b.covers[0].hp,80);
 archer.x=500;archer.y=600;foe.x=550;foe.y=600;
 wounded.x=510;wounded.y=620;wounded.hp=20;
 b.updateTargets();decideTactics(b);
 assert.equal(archer.kiteReady,3);
 assert.equal(wounded.tactic,'retreat');
 assert.equal(wounded.qiUntil,2.5);
 b.time=10;decideTactics(b);
 assert.equal(wounded.qiUntil,2.5);
});
test('two arrived allies charge for 2.5s and land a stronger opening burst',()=>{
 const b=battle(profile(['T08','X08','T23']),[row(0,2)],[row(0,2)]);
 const [a,c,enemy]=b.units;
 decideTactics(b);
 assert.equal(a.tactic,'form');
 assert.equal(enemy.tactic,'advance');
 Object.assign(a,a.tacticalGoal);Object.assign(c,c.tacticalGoal);
 b.time=1.2;decideTactics(b);
 assert.equal(a.tactic,'charge');
 close(a.tacticalUntil,3.7);
 const hp=enemy.hp;
 b.hit(a,enemy);
 close(hp-enemy.hp,a.atk*1.65);
 const after=enemy.hp;
 b.hit(a,enemy);
 close(after-enemy.hp,a.atk);
});
test('capture acceleration, larger own control radius, +18% range and periodic non-stacking hold healing',()=>{
 const b=battle(profile(['T04','T17','X16']),[row(1)],[row(1)]);
 const [unit,enemy]=b.units,flag=b.objectives[0];
 Object.assign(unit,{x:flag.x,y:flag.y,squad:0});
 b.updateTargets();
 for(let j=0;j<22;j++)advanceObjectives(b,.1);
 assert.equal(flag.owner,null);
 advanceObjectives(b,.1);
 assert.equal(flag.owner,0);
 unit.x+=260;unit.hp-=20;
 b.squadOrders.set(0,{kind:'hold',x:unit.x,y:unit.y});
 close(fieldAttackRange(b,unit),unit.range*1.18);
 const other=b.objectives[1];
 Object.assign(other,{x:flag.x,y:flag.y,owner:0});
 const hp=unit.hp;
 for(let j=0;j<20;j++)advanceObjectives(b,.1);
 close(unit.hp,hp+unit.maxHp*.015);
 unit.walking=true;
 for(let j=0;j<20;j++)advanceObjectives(b,.1);
 close(unit.hp,hp+unit.maxHp*.015);
 Object.assign(other,{owner:1,x:enemy.x,y:enemy.y});
 enemy.x+=260;
 close(fieldAttackRange(b,enemy),enemy.range);
});
test('only protected allied chapter-five firearms tick cooldown 12% faster',()=>{
 const b=battle(profile(['T26','X26']),[row(30),row(31),row(1)],[row(30)]);
 const [gun,grenade,bow,enemy]=b.units;
 for(const u of b.units)u.clock=1;
 gun.qiUntil=1;grenade.chapter5GuardUntil=1;bow.qiUntil=1;enemy.qiUntil=1;
 for(const u of b.units)b.actUnit(u,.088);
 close(gun.clock,.9);close(grenade.clock,.9);close(bow.clock,.912);close(enemy.clock,.912);
 grenade.chapter5GuardSpent=true;
 b.actUnit(grenade,.088);
 close(grenade.clock,.812);
});
test('stillness and quick waits earn no repeat skip credit, movement and real battle restore it across saves',()=>{
 const original=profile();
 const first=endCurrentDay(original);
 assert.ok(first.ok,first.message);
 assert.equal(first.profile.expedition.food,112);
 assert.deepEqual(first.profile.expedition.endDayAnchor,{x:180,y:820,region:'valley'});
 assert.equal(original.expedition.day,1);
 assert.equal(endCurrentDay(JSON.parse(JSON.stringify(first.profile))).ok,false);
 const peaceful=structuredClone(first.profile);
 for(const patrol of peaceful.expedition.patrols)Object.assign(patrol,{alive:false,respawnDay:999,respawnAt:1e12});
 const step=createWorldStepper();
 let p=step(peaceful,.25,{active:true}).profile;
 assert.match(endDayRestriction(p),/300/);
 for(let i=0;i<8;i++)p=step(p,.25,{active:true,vector:{x:i%2?-1:1,y:0}}).profile;
 assert.match(endDayRestriction(p),/300/);
 for(let i=0;i<8;i++)p=step(p,.25,{active:true,vector:{x:0,y:-1}}).profile;
 assert.equal(endDayRestriction(p),'');
 assert.equal(endCurrentDay(p).profile.expedition.day,3);
 for(const result of ['retreat','loss','win']){
  const open=fort(first.profile),resolved=settleEncounter(open.profile,outcome(open,{result}));
  assert.equal(endDayRestriction(resolved.profile)==='',result!=='retreat');
 }
});
test('session stepping matches the pure API in both regions and detaches each saved revision',()=>{
 for(const region of ['valley','north']){
  let p=profile([],['B03']);
  if(region==='north'){
   p.expedition.forts=FORTS.map(f=>f.id);
   p.expedition.player={x:FORTS[2].x,y:FORTS[2].y};
   p=travelRegion(p,'north').profile;
  }
  const initial=structuredClone(p),step=createWorldStepper(),input={active:true,vector:{x:1,y:0}};
  let slow=p,fast=p;
  for(let i=0;i<30;i++){
   slow=advanceWorld(slow,1/60,input).profile;
   fast=step(fast,1/60,input).profile;
  }
  assert.deepEqual(fast,slow);
  assert.deepEqual(p,initial);
  assert.equal(getFog(p).sight,218);
  const noBuilding=structuredClone(p);delete noBuilding.tree.buildings.B03;
  assert.equal(getFog(noBuilding).sight,190);
  assert.ok(getFog(advanceWorld(p,.01,{active:true}).profile).cells.length>
   getFog(advanceWorld(noBuilding,.01,{active:true}).profile).cells.length);
  const checkpoint=expeditionCheckpoint(fast);
  checkpoint.profile.revision++;
  const snapshot=structuredClone(checkpoint.profile);
  const restarted=step(checkpoint.profile,.25,{active:true,vector:{x:-1,y:0}}).profile;
  assert.equal(restarted.revision,snapshot.revision);
  assert.deepEqual(checkpoint.profile,snapshot);
  assert.notDeepEqual(restarted,checkpoint.profile);
 }
});
