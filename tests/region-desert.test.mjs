import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh,UNITS} from '../src/game.js';
import {normalizeProfile} from '../src/profile.js';
import {transactTree} from '../src/tree-progression.js';
import {validate} from '../src/save.js';
import {NORTH,northComplete} from '../src/region-north.js';
import {endCurrentDay,endDayRestriction} from '../src/expedition-clock.js';
import {DESERT,NORTH_DESERT_EXIT,desertRegionEngine as desert,defaultDesert} from '../src/region-desert.js';
import {
 FORTS,activePosition,activeRegion,advanceWorld,atSupply,beginEncounter,encounterArmy,getFog,getWorldEntities,
 interact,normalizeExpeditionProfile,regionTravelOptions,resourceSummary,settleEncounter,travelRegion,
} from '../src/expedition.js';

const coordinates=({x,y})=>({x,y});
const target=(p,id)=>getWorldEntities(p).find(entity=>entity.id===id);
const map=p=>p.expedition.regions.desert;
const convoy=DESERT.patrolOrigins.find(origin=>origin.convoy);
const convoyState=state=>state.patrols.find(patrol=>patrol.id===convoy.id);
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function readyNorth({boss=false}={}){
 const profile=normalizeProfile(fresh());
 profile.expedition.forts=FORTS.map(fort=>fort.id);
 profile.expedition.player=coordinates(FORTS.at(-1));
 const result=travelRegion(profile,'north');
 assert.ok(result.ok,result.message);
 if(boss)result.profile.expedition.north=northComplete(result.profile.expedition.north,'fort',NORTH.boss.id);
 return result.profile;
}
function enterDesert(){
 const profile=readyNorth({boss:true});
 profile.expedition.north.player=coordinates(NORTH_DESERT_EXIT);
 const result=travelRegion(profile,'desert');
 assert.ok(result.ok,result.message);
 return result.profile;
}
function expectOk(result){
 assert.ok(result.ok,result.message);
 return result.profile;
}
function finish(p,result='win'){
 const battle=p.expedition.pendingEncounter;
 return settleEncounter(p,{id:battle.id,result,survivors:battle.army});
}

test('desert opens only from the northeast after North Citadel and initializes once',()=>{
 const north=readyNorth(),pre=JSON.stringify(north);
 const exit=regionTravelOptions(north).find(route=>route.to==='desert');
 assert.equal(exit.unlocked,false);
 assert.equal(exit.nearby,false);
 assert.equal(exit.exit.id,NORTH_DESERT_EXIT.id);
 assert.equal(travelRegion(north,'desert').ok,false);
 assert.equal(JSON.stringify(north),pre);
 north.expedition.north.player=coordinates(NORTH_DESERT_EXIT);
 assert.equal(travelRegion(north,'desert').ok,false);
 assert.equal(north.expedition.regions,undefined);
 north.expedition.north=northComplete(north.expedition.north,'fort',NORTH.boss.id);
 north.expedition.north.player=coordinates(NORTH.camp);
 assert.equal(travelRegion(north,'desert').ok,false);
 north.expedition.north.player=coordinates(NORTH_DESERT_EXIT);
 const enabled=target(north,NORTH_DESERT_EXIT.id);
 assert.equal(enabled.to,'desert');
 assert.equal(enabled.unlocked,true);
 const result=travelRegion(north,'desert');
 const profile=expectOk(result);
 assert.equal(activeRegion(profile),'desert');
 assert.deepEqual(activePosition(profile),coordinates(DESERT.camp));
 assert.deepEqual(map(profile),defaultDesert());
 assert.deepEqual(profile.expedition.army,north.expedition.army);
 assert.equal(profile.gold,north.gold);
 assert.equal(target(profile,DESERT.exit.id).to,'north');
 assert.equal(travelRegion(profile,'valley').ok,false);
 assert.ok(validate(profile));
});

test('three regions share one army, independent progress, and no clock jump on travel',()=>{
 let p=enterDesert();
 const event=DESERT.events[0];
 map(p).player=coordinates(event);
 p=expectOk(interact(p,'event',event.id,'claim'));
 const army=structuredClone(p.expedition.army),completed=[...p.expedition.north.forts],fog=getFog(p).cells;
 const balances=[p.gold,p.expedition.food,p.materials,p.spirit];
 const clock=[p.expedition.day,p.expedition.dayProgress,map(p).elapsed];
 map(p).player=coordinates(DESERT.exit);
 p=expectOk(travelRegion(p,'north'));
 assert.deepEqual(activePosition(p),coordinates(NORTH_DESERT_EXIT));
 p.expedition.north.player=coordinates(NORTH.exit);
 p=expectOk(travelRegion(p,'valley'));
 p=expectOk(travelRegion(p,'north'));
 p.expedition.north.player=coordinates(NORTH_DESERT_EXIT);
 p=expectOk(travelRegion(p,'desert'));
 assert.deepEqual(map(p).events,[event.id]);
 assert.deepEqual(p.expedition.north.forts,completed);
 assert.deepEqual(getFog(p).cells,fog);
 assert.deepEqual([p.gold,p.expedition.food,p.materials,p.spirit],balances);
 assert.deepEqual([p.expedition.day,p.expedition.dayProgress,map(p).elapsed],clock);
 assert.deepEqual(p.expedition.army,army);
 assert.deepEqual(normalizeExpeditionProfile(JSON.parse(JSON.stringify(p))),p);
});

test('ending the day in desert saves one global settlement and anchors the new region',()=>{
 let p=enterDesert();
 p.expedition.dayProgress=110;
 const prior=structuredClone(p);
 const ended=endCurrentDay(p);
 p=expectOk(ended);
 assert.equal(p.expedition.day,prior.expedition.day+1);
 assert.equal(p.expedition.dayProgress,0);
 assert.equal(map(p).elapsed,10);
 assert.deepEqual(p.expedition.north,prior.expedition.north);
 assert.deepEqual(p.expedition.player,prior.expedition.player);
 assert.equal(p.expedition.food,prior.expedition.food+ended.daySettlement.foodDelta);
 assert.deepEqual(p.expedition.endDayAnchor,{...coordinates(DESERT.camp),region:'desert'});
 p=normalizeProfile(JSON.parse(JSON.stringify(p)));
 assert.match(endDayRestriction(p),/300/);
 assert.equal(endCurrentDay(p).ok,false);
 map(p).player=coordinates(DESERT.exit);
 p=expectOk(travelRegion(p,'north'));
 assert.deepEqual(p.expedition.endDayAnchor,{...coordinates(NORTH_DESERT_EXIT),region:'north'});
 assert.ok(validate(p));
});

test('paid or captured beacon permanently clears fog and connected beacons offer retreat',()=>{
 let p=enterDesert();
 const [west,east]=DESERT.outposts;
 p.gold=2000;p.materials=500;
 map(p).player=coordinates(west);
 const before=getFog(p).cells;
 const kind=interact(p,'outpost',west.id).event.eventType;
 assert.equal(kind,'desert-outpost');
 p=expectOk(interact(p,'outpost',west.id,'repair'));
 assert.equal(p.gold,2000-west.repairCost.gold);
 assert.equal(p.materials,500-west.repairCost.materials);
 assert.equal(atSupply(p),true);
 const opened=getFog(p).cells;
 assert.ok(opened.length>before.length);
 assert.ok(before.every(cell=>opened.includes(cell)));
 assert.equal(target(p,'desert-patrol-salt').visible,true);
 assert.equal(interact(p,'outpost',west.id,'repair').ok,false);
 p=expectOk(interact(p,'outpost',west.id,'retreat'));
 map(p).player=coordinates(east);
 p=expectOk(interact(p,'outpost',east.id,'fight'));
 p=expectOk(finish(p));
 assert.deepEqual(map(p).outposts,[west.id,east.id]);
 assert.equal(target(p,'desert-patrol-ash').visible,true);
 assert.equal(atSupply(p),false);
 map(p).player=coordinates(DESERT.forts[0]);
 p=expectOk(beginEncounter(p,'fort',DESERT.forts[0].id));
 p=expectOk(finish(p));
 assert.equal(resourceSummary(p).levelCap,DESERT.forts[0].levelCap);
 map(p).player=coordinates(east);
 assert.equal(atSupply(p),true);
 p=expectOk(interact(p,'outpost',east.id,'retreat'));
 map(p).player=coordinates(DESERT.forts[1]);
 p=expectOk(beginEncounter(p,'fort',DESERT.forts[1].id));
 p=expectOk(finish(p,'retreat'));
 assert.deepEqual(activePosition(p),coordinates(east));
 assert.ok(opened.every(cell=>getFog(p).cells.includes(cell)));
 assert.ok(validate(p));
});

test('convoy dwells, follows both directions, and replays deterministically after a save',()=>{
 const start=defaultDesert();
 const idle=desert.step(start,10,{active:false});
 assert.deepEqual(idle.state,start);
 const first=desert.step(start,.25,{active:true,deployed:false}).state;
 assert.equal(convoyState(first).departAt,.25+convoy.convoy.pauseSeconds);
 assert.deepEqual(coordinates(convoyState(first)),coordinates(convoy));
 let a=first,b=JSON.parse(JSON.stringify(first)),outbound=false,turnaround=false,returning=false;
 for(let i=0;i<300;i++){
  a=desert.step(a,.25,{active:true,deployed:false}).state;
  b=desert.step(b,.25,{active:true,deployed:false}).state;
  const transport=convoyState(a);
  outbound||=transport.x>convoy.x+80&&transport.routeIndex<5;
  turnaround||=transport.routeIndex===5&&transport.departAt!==undefined;
  returning||=transport.routeIndex>=6&&transport.x<DESERT.boss.x-80;
  assert.deepEqual(coordinates(transport),coordinates(convoyState(b)));
  assert.ok(desert.validate(a));
 }
 assert.ok(outbound&&turnaround&&returning);
 assert.deepEqual(a,b);
});

test('intercepting the convoy freezes its path, pays once, and changes actual citadel strength',()=>{
 let p=enterDesert();
 map(p).player=coordinates(convoy);
 const before=target(p,DESERT.boss.id).enemyCount;
 const advancing=advanceWorld(p,.25,{active:true});
 p=expectOk(advancing);
 assert.equal(advancing.encounter.targetId,convoy.id);
 assert.equal(advancing.encounter.kind,'patrol');
 assert.equal(advancing.encounter.region,'desert');
 assert.equal(travelRegion(p,'north').ok,false);
 const snapshot=normalizeExpeditionProfile(JSON.parse(JSON.stringify(p)));
 assert.deepEqual(snapshot.expedition.pendingEncounter,p.expedition.pendingEncounter);
 assert.deepEqual(advanceWorld(p,.25,{active:true}).profile,p);
 const retreat=finish(snapshot,'retreat');
 assert.ok(retreat.ok,retreat.message);
 assert.equal(retreat.loot.food,0);
 assert.equal(target(retreat.profile,DESERT.boss.id).enemyCount,before);
 assert.equal(convoyState(map(retreat.profile)).alive,true);
 const battleId=p.expedition.pendingEncounter.id;
 const result=finish(p);
 p=expectOk(result);
 assert.equal(result.loot.gold,convoy.loot.gold);
 assert.equal(result.loot.food,convoy.loot.food);
 assert.equal(result.loot.materials,convoy.loot.materials);
 assert.equal(result.loot.spirit,convoy.loot.spirit);
 assert.deepEqual(map(p).disruptedConvoys,[convoy.id]);
 assert.equal(target(p,DESERT.boss.id).supplyReduction,convoy.convoy.reduction);
 assert.equal(target(p,DESERT.boss.id).enemyCount,before-convoy.convoy.reduction);
 assert.equal(settleEncounter(p,{id:battleId,result:'win',survivors:[]}).ok,false);
 for(const fort of DESERT.forts){
  map(p).player=coordinates(fort);
  p=expectOk(beginEncounter(p,'fort',fort.id));
  p=expectOk(finish(p));
 }
 const preview=target(p,DESERT.boss.id);
 assert.equal(preview.enemyCount,before-convoy.convoy.reduction-DESERT.boss.flankReduction*2);
 map(p).player=coordinates(DESERT.boss);
 const assault=beginEncounter(p,'fort',DESERT.boss.id);
 assert.ok(assault.ok,assault.message);
 assert.equal(assault.encounter.enemyCount,preview.enemyCount);
 const army=encounterArmy(assault.encounter);
 assert.deepEqual(army,encounterArmy(preview));
 assert.equal(army.reduce((sum,row)=>sum+row.count,0),preview.enemyCount);
 assert.deepEqual(army.filter(row=>row.type>=34).map(row=>row.type),[34,35,36,37]);
 assert.ok(army.every(row=>UNITS[row.type]));
 p=expectOk(finish(assault.profile));
 assert.ok(map(p).forts.includes(DESERT.boss.id));
 assert.equal(resourceSummary(p).levelCap,DESERT.boss.levelCap);
 assert.deepEqual(map(p).disruptedConvoys,[convoy.id]);
});

test('taking the terminal directly stops its convoy without recording an interception',()=>{
 let p=enterDesert();
 map(p).player=coordinates(DESERT.boss);
 p=expectOk(beginEncounter(p,'fort',DESERT.boss.id));
 const result=finish(p);
 p=expectOk(result);
 assert.equal(result.loot.gold,DESERT.boss.loot.gold);
 assert.deepEqual(map(p).disruptedConvoys,[]);
 assert.equal(convoyState(map(p)).alive,false);
 assert.equal(target(p,DESERT.boss.id).supplyReduction,0);
 assert.ok(validate(p));
});

test('walkable sand slows joystick and click movement while roads and obstacles keep their roles',()=>{
 const plain={x:820,y:825},sand={x:820,y:510};
 assert.equal(desert.movementFactor(plain),1);
 assert.equal(desert.movementFactor(sand),.6);
 for(const motion of [{vector:{x:1,y:0}}, {target:{x:912,y:510}}]){
  const state=defaultDesert();
  state.player=coordinates(sand);
  const moved=desert.step(state,.25,{active:true,deployed:false,...motion}).state.player;
  assert.ok(Math.abs(distance(sand,moved)-DESERT.speed*.25*.6)<1e-9);
 }
 const state=defaultDesert();state.player=plain;
 const moved=desert.step(state,.25,{active:true,deployed:false,vector:{x:1,y:0}}).state.player;
 assert.equal(distance(plain,moved),DESERT.speed*.25);
 for(const road of DESERT.roads)for(const [index,point] of road.points.entries()){
  assert.equal(desert.walkable(point),true,road.id);
  if(index)assert.ok(desert.lineOfSight(road.points[index-1],point),road.id);
 }
});

test('forged desert state, delayed convoy, and changed pending counts are rejected by save validation',()=>{
 const locked=readyNorth();
 locked.expedition.regions={desert:defaultDesert()};
 assert.equal(validate(locked),false);
 const p=enterDesert();
 for(const change of [
  e=>{e.version=1},
  e=>delete e.regions.desert,
  e=>e.regions.desert.version++,
  e=>e.regions.desert.disruptedConvoys.push('fake'),
  e=>e.regions.desert.disruptedConvoys.push(convoy.id),
  e=>convoyState(e.regions.desert).departAt=-1,
 ]){
  const invalid=structuredClone(p);
  change(invalid.expedition);
  assert.equal(validate(invalid),false);
 }
 map(p).player=coordinates(DESERT.boss);
 const pending=expectOk(beginEncounter(p,'fort',DESERT.boss.id));
 pending.expedition.pendingEncounter.enemyCount++;
 assert.equal(validate(pending),false);
});

test('WP-4 pending desert encounters retain their roster while new attacks include mounted flankers',()=>{
 const p=enterDesert(),fort=DESERT.forts[0];
 map(p).player=coordinates(fort);
 const started=beginEncounter(p,'fort',fort.id);
 const modern=expectOk(started),old=structuredClone(modern);
 old.expedition.pendingEncounter.contentVersion=1;
 assert.ok(validate(old));
 assert.equal(encounterArmy(old.expedition.pendingEncounter).some(row=>row.type===27),false);
 assert.ok(encounterArmy(modern.expedition.pendingEncounter).some(row=>row.type===27&&row.count>0));
 assert.equal(encounterArmy(modern.expedition.pendingEncounter).reduce((n,row)=>n+row.count,0),fort.enemyCount);
});

test('the meditation platform increases actual fog reveal in the desert',()=>{
 const p=enterDesert();
 Object.assign(p,{gold:20000,materials:2000,spirit:2000});
 let upgraded=structuredClone(p);
 for(const id of ['X01','X02','X03'])upgraded=expectOk(transactTree(upgraded,{id,kind:'research'}));
 upgraded=expectOk(transactTree(upgraded,{id:'B03',kind:'build',slot:0}));
 const reveal=profile=>expectOk(advanceWorld(profile,.25,{active:true}));
 assert.equal(getFog(upgraded).sight,218);
 assert.ok(map(reveal(upgraded)).explored.length>map(reveal(p)).explored.length);
});
