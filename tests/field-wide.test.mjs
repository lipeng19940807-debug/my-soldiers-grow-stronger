import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle} from '../src/field-battle.js';
import {deploymentView,fieldGeometry,fieldSegmentAllowed,moveFieldUnit,nearestCrossing,reinforcementArea,riverSide,WIDE_FIELD} from '../src/field-geometry.js';
import {formationCells} from '../src/field-formation.js';

const bridgeField={...WIDE_FIELD,scenicField:true,terrain:'bridge'};
const army=[{type:0,count:6,level:1}];
const inView=(p,view)=>p.x>=view.x&&p.x<=view.x+view.width&&p.y>=view.y&&p.y<=view.y+view.height;
const bridgeMid=crossing=>(crossing.top+crossing.bottom)/2;

function follow(from,to,speed=155){
 const bridge=fieldGeometry(bridgeField).bridge;
 const unit={...from},crossings=new Set();
 for(let step=0;step<1800&&Math.hypot(unit.x-to.x,unit.y-to.y)>.01;step++){
  const prev={...unit};
  const moved=moveFieldUnit(bridgeField,unit,to,.1,speed);
  assert.ok(moved<=speed*.1+1e-8,'a step must stay within its movement budget');
  assert.ok(fieldSegmentAllowed(bridgeField,prev,unit),'a step must not cross water');
  if(riverSide(bridge,unit)===0)crossings.add(bridge.crossings.indexOf(nearestCrossing(bridge,unit.y)));
 }
 assert.ok(Math.hypot(unit.x-to.x,unit.y-to.y)<.01,`the route must arrive at ${to.x},${to.y}`);
 return [...crossings];
}

test('wide deploy cells fit the opening camera and spawn both armies on dry banks',()=>{
 const battle=new FieldBattle({...bridgeField,player:army,enemy:army,playerCap:4,enemyCap:4});
 const view=deploymentView(battle);
 assert.deepEqual(view,{x:810,y:405,width:2700,height:1350});
 const cells=formationCells(battle.width,battle.height,battle.wideField);
 const slots=Array(9).fill(null);
 slots[8]={type:0,count:4};
 assert.equal(battle.deployFormation(slots),true);
 battle.arrangeEnemySquads();
 const bridge=fieldGeometry(battle).bridge;
 for(const unit of battle.units){
  assert.ok(inView(unit,view));
  assert.equal(riverSide(bridge,unit),unit.side?1:-1);
 }
 const {x,y,width,height}=cells[8];
 assert.ok(battle.units.filter(u=>!u.side).every(unit=>inView(unit,{x,y,width,height})));
 assert.equal(battle.deployCover(x+3,y+15),true);
 assert.equal(battle.deployCover(x+width-3,y+160),false,'cover may not enter the river approach beyond the cover zone');
});

test('wide bridge routes choose the nearby main deck or the southern ford without walking on water',()=>{
 const g=fieldGeometry(bridgeField),{bridge}=g;
 const [main,ford]=bridge.crossings;
 const low=ford.bottom+95,high=main.top-230;
 const west=g.minX+210,east=g.maxX-210;
 assert.equal(fieldSegmentAllowed(bridgeField,{x:west,y:high},{x:east,y:high}),false);
 assert.deepEqual(follow({x:west,y:high},{x:east,y:high}),[0]);
 assert.deepEqual(follow({x:east,y:low},{x:west,y:low}),[1]);
 const boatlessStart={x:g.cx,y:bridgeMid(main)},boatlessGoal={x:g.cx,y:bridgeMid(ford)};
 assert.equal(fieldSegmentAllowed(bridgeField,boatlessStart,boatlessGoal),false);
 assert.deepEqual(follow(boatlessStart,boatlessGoal),[0,1]);
});

test('a far-bank rally moves a unit beyond both opening-view edges and water rallies snap near their lane',()=>{
 const battle=new FieldBattle({...bridgeField,player:army,enemy:army,playerCap:1,enemyCap:1});
 const slots=Array(9).fill(null);
 slots[8]={type:0,count:1};
 battle.deployFormation(slots);
 battle.arrangeEnemySquads();
 const view=deploymentView(battle),g=fieldGeometry(battle);
 const scout=battle.units.find(u=>u.side===0),observer=battle.units.find(u=>u.side===1);
 scout.speed=145;
 scout.atk=observer.atk=0;
 observer.speed=0;
 battle.start();
 const lowerWaterY=g.bridge.crossings[1].bottom+48;
 assert.equal(battle.setRally(g.cx,lowerWaterY),true);
 assert.equal(battle.rally.y,g.bridge.crossings[1].bottom);
 for(let step=0;step<3600&&!scout.rallyArrived;step++){
  const prev={...scout};
  battle.step(1/60);
  assert.ok(fieldSegmentAllowed(battle,prev,scout));
 }
 assert.ok(scout.rallyArrived&&riverSide(g.bridge,scout)===0,'the scout reaches the ford on its own');
 assert.equal(nearestCrossing(g.bridge,scout.y),g.bridge.crossings[1]);
 const destination={x:g.maxX-150,y:g.maxY-60};
 assert.equal(battle.setRally(destination.x,destination.y),true);
 for(let step=0;step<6000&&!scout.rallyArrived;step++){
  const prev={...scout};
  battle.step(1/60);
  assert.ok(fieldSegmentAllowed(battle,prev,scout));
 }
 assert.ok(scout.rallyArrived,'the real combat unit should reach the expanded flank');
 assert.ok(scout.x>view.x+view.width&&scout.y>view.y+view.height);
});

test('wide reinforcements enter from dry roads outside the default camera, preserving army caps',()=>{
 const battle=new FieldBattle({...bridgeField,player:army,enemy:army,playerCap:4,enemyCap:4});
 const slots=Array(9).fill(null);
 slots[4]={type:0,count:4};
 battle.deployFormation(slots);
 battle.arrangeEnemySquads();
 battle.start();
 const firstReserveId=battle.nextId;
 const casualties=battle.units.filter(unit=>unit.id===1||unit.id===5);
 assert.equal(casualties.length,2);
 for(const unit of casualties)unit.hp=0;
 battle.step(1/60);
 const view=deploymentView(battle),g=fieldGeometry(battle);
 const arrivals=battle.units.filter(unit=>unit.id>=firstReserveId);
 assert.equal(arrivals.find(unit=>!unit.side)?.squad,4);
 assert.equal(arrivals.length,2);
 for(const unit of arrivals){
  const {left,right,top,bottom}=reinforcementArea(battle,unit.side);
  assert.ok(unit.x>=left&&unit.x<=right&&unit.y>=top&&unit.y<=bottom);
  assert.ok(unit.side?unit.x>view.x+view.width:unit.x<view.x);
  assert.ok(unit.x>g.minX&&unit.x<g.maxX);
  assert.equal(riverSide(g.bridge,unit),unit.side?1:-1);
 }
 assert.deepEqual(battle.summary().active,[4,4]);
 assert.deepEqual(battle.summary().reserve,[1,1]);
 assert.deepEqual(battle.summary().dead,[1,1]);
});

test('the no-contact timeout allows an active march across the wider ground',()=>{
 const battle=new FieldBattle({...bridgeField,terrain:'plain',player:army,enemy:army,playerCap:1,enemyCap:1});
 const [scout,enemy]=battle.units;
 scout.x=500;scout.y=1500;scout.speed=35;scout.atk=0;
 enemy.x=4000;enemy.y=500;enemy.speed=0;enemy.atk=0;
 battle.start();
 battle.setRally(3950,1800);
 for(let frame=0;frame<73*60;frame++)battle.step(1/60);
 assert.equal(battle.phase,'battle');
 assert.ok(scout.x>2900&&scout.walking&&!scout.rallyArrived);
 for(let frame=0;frame<33*60&&!scout.rallyArrived;frame++)battle.step(1/60);
 assert.ok(scout.rallyArrived);
 assert.equal(battle.phase,'battle');
 battle.time=240;
 battle.checkResult();
 assert.equal(battle.result,'retreat');
});
