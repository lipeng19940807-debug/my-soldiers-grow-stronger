import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle} from '../src/field-battle.js';
import {WIDE_FIELD,fieldGeometry,fieldSegmentAllowed,moveFieldUnit,battlefieldSiteLayout} from '../src/field-geometry.js';
import {updateSiegeOrders,blastFortifications,encounterSite,encounterUsesTactics} from '../src/field-siege.js';
import {advanceObjectives} from '../src/field-objectives.js';
import {reuseFormationDraft} from '../src/formation-draft.js';
import {beginEncounter,FORTS,settleEncounter,normalizeExpeditionProfile,validateExpedition} from '../src/expedition.js';
import {fresh} from '../src/game.js';
const row=(type,count=1)=>({type,count,level:1,skill:0});
const make=(site='north-citadel',player=[row(0)],enemy=[row(0)])=>new FieldBattle({...WIDE_FIELD,scenicField:true,site,terrain:site==='north-pass'?'bridge':'plain',player,enemy});

for(const site of ['north-citadel','north-pass'])test(site+' routes through both traversable gaps and rejects direct wall crossings',()=>{
 const b=make(site),{bridge}=fieldGeometry(b);
 const left=bridge.left-210,right=bridge.right+210,between=(bridge.crossings[0].bottom+bridge.crossings[1].top)/2;
 assert.equal(fieldSegmentAllowed(b,{x:left,y:between},{x:right,y:between}),false);
 for(const lane of battlefieldSiteLayout(b).lanes){
  const from={x:left,y:lane.y},to={x:right,y:lane.y};
  const unit={...from};
  assert.ok(fieldSegmentAllowed(b,from,to));
  for(let i=0;i<300;i++)moveFieldUnit(b,unit,to,1/60,220);
  assert.ok(Math.hypot(unit.x-to.x,unit.y-to.y)<1);
 }
});
test('preset defences leave all three deployment slots available and absorb the correct side',()=>{
 const b=make('north-citadel',[row(1)],[row(1)]);
 const enemyCover=b.covers[0],neutral=b.covers[2];
 assert.equal(b.deployedCoverCount,0);
 assert.equal(b.removeCover(),false);
 assert.ok(b.deployCover(1200,900));
 assert.equal(b.deployedCoverCount,1);
 assert.ok(b.removeCover());
 assert.equal(b.covers.length,3);
 const [a,e]=b.units;
 for(const [from,to,direction,c] of [[a,e,1,enemyCover],[a,e,1,neutral],[e,a,-1,neutral]]){
  Object.assign(from,{x:c.x-90*direction,y:c.y,atk:20});
  Object.assign(to,{x:c.x+30*direction,y:c.y,hp:100});
  const hp=c.hp;
  b.hit(from,to);
  assert.ok(Math.abs(c.hp-(hp-9))<1e-8);
  assert.equal(to.hp,89);
 }
 // A friendly unit on the other side of a red preset does not claim defender cover.
 Object.assign(e,{x:enemyCover.x+90,y:enemyCover.y,atk:20});
 Object.assign(a,{x:enemyCover.x-30,y:enemyCover.y,hp:100});
 const hp=enemyCover.hp;
 b.hit(e,a);
 assert.equal(enemyCover.hp,hp);
 assert.equal(a.hp,80);
});
test('stone and wood fortifications receive explosive damage once per blast and break',()=>{
 const b=make(),cover=b.covers[0],source={side:0,atk:350};
 blastFortifications(b,source,cover,82);
 assert.equal(cover.hp,0);
 assert.equal(b.highlights.filter(h=>h.kind==='coverBreak').length,1);
 blastFortifications(b,source,cover,82);
 assert.equal(b.highlights.filter(h=>h.kind==='coverBreak').length,1);
});
test('enemy shield line occupies a point while fast squads take the less defended crossing',()=>{
 const b=make('north-citadel',[row(2)],[row(2),row(5)]);
 b.arrangeEnemySquads();b.start();
 const [p0,p1]=b.objectives,friend=b.units.find(u=>u.side===0),scout=b.units.find(u=>u.type===5),guard=b.units.find(u=>u.side===1&&u.type===2);
 Object.assign(friend,{x:p0.x,y:p0.y});
 b.updateTargets();
 updateSiegeOrders(b);
 assert.equal(guard.siegeOrder.kind,'hold');
 assert.equal(scout.siegeOrder.kind,'flank');
 assert.equal(scout.siegeOrder.y,p1.y);
 const y=scout.siegeOrder.y;
 b.actUnit(scout,.1);
 assert.ok(scout.walking);
 assert.equal(scout.siegeOrder.y,y);
});
test('point loss shakes only nearby losing troops for 2.5s and rally clears it',()=>{
 const b=make('north-citadel',[row(1)],[row(0,2)]);
 b.start();
 const flag=b.objectives[0];
 const friendly=b.units.find(u=>u.side===0);
 for(const u of b.units){u.x=flag.x;u.y=flag.y}
 flag.owner=0;
 b.updateTargets();
 for(let i=0;i<30;i++)advanceObjectives(b,.1);
 assert.equal(flag.owner,1);
 assert.equal(friendly.shakenUntil,b.time+2.5);
 assert.ok(b.units.filter(u=>u.side===1).every(u=>u.shakenUntil===undefined));
 friendly.clock=1;
 b.actUnit(friendly,.1);
 assert.ok(Math.abs(friendly.clock-.91)<1e-8);
 assert.ok(b.useSkill('rally'));
 assert.equal(friendly.shakenUntil,0);
});
test('settlement stores bounded drafts, restart reloads them, and reuse respects actual survivors',()=>{
 const p=normalizeExpeditionProfile(fresh());
 Object.assign(p.expedition.player,FORTS[0]);
 const {profile,encounter}=beginEncounter(p,'fort','fort1');
 const slots=Array(9).fill(null);slots[3]={type:0,count:12,order:{kind:'escort',targetSlot:4}};
 slots[4]={type:1,count:6};
 const settled=settleEncounter(profile,{id:encounter.id,result:'retreat',survivors:[{type:0,count:4,merc:0}],formation:slots});
 assert.ok(settled.ok,settled.message);
 const loaded=JSON.parse(JSON.stringify(settled.profile));
 assert.ok(validateExpedition(loaded.expedition));
 const b=make('north-citadel',[row(0,4)]),draft=loaded.expedition.formationDraft;
 assert.equal(reuseFormationDraft({...encounter,targetId:'fort2'},draft,b),null);
 const restored=reuseFormationDraft(encounter,draft,b);
 assert.deepEqual(restored[3],{type:0,count:4,order:null});
 assert.equal(restored[4],null);
 assert.equal(draft.slots[3].count,12);
 assert.ok(b.deployFormation(restored));
 assert.equal(settleEncounter(loaded,{id:encounter.id,result:'win',survivors:[]}).ok,false);
});

test('two-point strongholds and the desert convoy get tactical orders while early patrols keep advancing',()=>{
 for(const encounter of [
  {kind:'fort',targetId:'fort2',terrain:'bridge'},
  {kind:'frontier',targetId:'frontier',terrain:'forest'},
  {kind:'fort',targetId:'north-watch',region:'north'},
  {kind:'fort',targetId:'desert-beacon-west',region:'desert'},
  {kind:'patrol',targetId:'desert-convoy',region:'desert'},
  {kind:'fort',targetId:'fort1'},
  {kind:'patrol',targetId:'scout1',terrain:'forest'},
  {kind:'patrol',targetId:'desert-patrol-salt',region:'desert'},
 ]){
  const enabled=encounterUsesTactics(encounter);
  assert.equal(enabled,!['fort1','scout1','desert-patrol-salt'].includes(encounter.targetId));
  const b=new FieldBattle({...WIDE_FIELD,site:encounterSite(encounter),terrain:encounter.terrain,enemyTactics:enabled,
   player:[row(2)],enemy:[row(23),row(27)]});
  b.arrangeEnemySquads();b.start();b.updateTargets();
  assert.equal(b.units.find(unit=>unit.type===23).siegeOrder?.kind,enabled?'hold':undefined);
  assert.equal(b.units.find(unit=>unit.type===27).siegeOrder?.kind,enabled?'flank':undefined);
 }
});
