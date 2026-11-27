import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle} from '../src/field-battle.js';
import {EXPANDED_FIELD,WIDE_FIELD,EXPEDITION_FIELD_CAP as cap,fieldGeometry,fieldSegmentAllowed,moveFieldUnit} from '../src/field-geometry.js';
import {autoFormation} from '../src/expedition-formation-ui.js';
import {livingSquads,partitionSquadFigures,squadFigures} from '../src/field-squads.js';

test('dense formation conserves headcounts and real reserves on both sides',()=>{
 const army=[0,1,2].map(type=>({type,count:300,level:7}));
 const battle=new FieldBattle({...EXPANDED_FIELD,player:army,enemy:army,playerCap:cap,enemyCap:cap,scenicField:true,terrain:'bridge'});
 battle.arrangeEnemySquads();
 const slots=autoFormation(battle);
 assert.equal(slots.filter(Boolean).length,6);
 assert.equal(battle.deployFormation(slots),true);
 assert.deepEqual(battle.summary().active,[600,600]);
 assert.deepEqual(battle.summary().reserve,[300,300]);
 battle.start();
 for(const unit of battle.units)if(unit.side===0&&unit.squad===3)unit.hp=0;
 battle.step(1/60);
 const summary=battle.summary(),groups=livingSquads(battle,{separateBanks:true});
 assert.deepEqual(summary.active,[600,600]);
 assert.deepEqual(summary.dead,[100,0]);
 assert.deepEqual(summary.reserve,[200,300]);
 assert.ok(groups.filter(group=>!group.side).every(group=>slots[group.slot]?.type===group.type));
 for(const side of [0,1])assert.equal(groups.filter(g=>g.side===side).reduce((sum,g)=>sum+g.count,0),600);
});

test('a squad crossing the river keeps one headcount and a single representative figure budget',()=>{
 const field={...EXPANDED_FIELD,scenicField:true,terrain:'bridge'};
 const bridge=fieldGeometry(field).bridge;
 const {centerY:y,left,right}=bridge;
 const units=[];
 for(const [count,x] of [[172,left-100],[21,(left+right)/2],[107,right+80]]){
  for(let i=0;i<count;i++)units.push({type:2,side:0,squad:1,x,y,hp:1});
 }
 units[0].hp=0;
 const [group,...other]=livingSquads({...field,units},{separateBanks:true});
 assert.equal(other.length,0);
 assert.equal(group.count,299);
 assert.deepEqual(group.parts.map(p=>[p.region,p.members.length]),[[-1,171],[1,107],[0,21]]);
 const parts=partitionSquadFigures(group);
 assert.equal(parts.reduce((sum,p)=>sum+p.figureCount,0),12);
 assert.ok(parts.every(p=>p.figureCount<=p.members.length));
 assert.deepEqual([4,6,7,30,90,300].map(squadFigures),[4,6,6,6,10,12]);
});

test('scenic bridge routes detour around the visible river bend from either bank',()=>{
 const field={...EXPANDED_FIELD,scenicField:true,terrain:'bridge'};
 const bridge=fieldGeometry(field).bridge;
 assert.equal(fieldSegmentAllowed(field,{x:700,y:300},{x:1700,y:300}),false);
 for(const [from,to] of [
  [{x:700,y:300},{x:1650,y:975}],
  [{x:1650,y:975},{x:701,y:966}],
  [{x:1670,y:305},{x:560,y:450}],
 ]){
  const unit={...from};
  let crossed=false;
  for(let i=0;i<500;i++){
   const old={...unit};
   moveFieldUnit(field,unit,to,.05,200);
   assert.ok(fieldSegmentAllowed(field,old,unit),'movement must stay on land or the bridge deck');
   if(unit.x>bridge.left+40&&unit.x<bridge.right-40){
    assert.ok(unit.y>=bridge.top&&unit.y<=bridge.bottom);
    crossed=true;
   }
  }
  assert.ok(crossed);
  assert.ok(Math.hypot(unit.x-to.x,unit.y-to.y)<1);
 }
});

test('one squad can occupy both crossings without changing its total headcount',()=>{
 const field={...WIDE_FIELD,terrain:'bridge',scenicField:true};
 const {bridge,cx}=fieldGeometry(field);
 const units=bridge.crossings.flatMap(({top,bottom})=>Array.from({length:70},()=>({
  type:2,side:0,squad:5,x:cx,y:(top+bottom)/2,hp:1,
 })));
 const groups=livingSquads({...field,units},{separateBanks:true});
 assert.equal(groups.length,1);
 assert.equal(groups[0].count,140);
 assert.deepEqual(groups[0].parts.map(part=>part.crossing),bridge.crossings);
 assert.deepEqual(partitionSquadFigures(groups[0]).map(part=>part.figureCount),[6,6]);
});
