import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle} from '../src/field-battle.js';
import {formationCells} from '../src/field-formation.js';

const nineSlots=(assigned={})=>Array.from({length:9},(_,slot)=>assigned[slot]??null);
const friendly=battle=>battle.units.filter(unit=>!unit.side);
const inside=(unit,cell)=>unit.x>cell.x&&unit.x<cell.x+cell.width&&unit.y>cell.y&&unit.y<cell.y+cell.height;

for(const field of [{width:800,height:600},{width:2400,height:1350}]){
 test(`formation creates real units in the chosen cells at ${field.width}px`,()=>{
  const battle=new FieldBattle({...field,terrain:'bridge',player:[{type:0,count:300},{type:1,count:30},{type:2,count:8}],enemy:[{type:0,count:12}],playerCap:330});
  const cells=formationCells(field.width,field.height);
  const slots=nineSlots({2:{type:0,count:300},3:{type:1,count:30}});
  const enemies=battle.units.filter(unit=>unit.side);
  assert.equal(cells.length,9);
  assert.ok(cells.every(cell=>cell.x+cell.width<field.width/2-30));
  assert.ok(battle.deployCover(250,200));
  const covers=battle.covers.slice();
  assert.ok(battle.deployFormation(slots));
  assert.equal(friendly(battle).filter(unit=>unit.type===0&&inside(unit,cells[2])).length,300);
  assert.equal(friendly(battle).filter(unit=>unit.type===1&&inside(unit,cells[3])).length,30);
  assert.equal(new Set(battle.units.map(unit=>unit.id)).size,battle.units.length);
  assert.deepEqual(battle.summary().reserve,[8,0]);
  assert.deepEqual(battle.units.filter(unit=>unit.side),enemies);
  assert.deepEqual(battle.covers,covers);
 });
}

test('formation rejects invalid or empty deployments without changing previous layout',()=>{
 const battle=new FieldBattle({player:[{type:0,count:10},{type:1,count:10}],playerCap:8});
 assert.ok(battle.deployFormation(nineSlots({8:{type:0,count:5}})));
 const before=structuredClone(battle.units),summary=battle.summary();
 for(const invalid of [null,[],new Array(9),nineSlots(),nineSlots({0:{type:0,count:1.5}}),nineSlots({0:{type:0,count:-1}}),nineSlots({0:{type:0,count:0}}),nineSlots({0:{type:'0',count:1}}),nineSlots({0:{type:6,count:1}}),nineSlots({0:{type:0,count:11}}),nineSlots({0:{type:0,count:4},1:{type:1,count:5}})]){
  assert.equal(battle.deployFormation(invalid),false);
  assert.deepEqual(battle.units,before);
  assert.deepEqual(battle.summary(),summary);
 }
 assert.equal(battle.deployFormation(nineSlots({0:{type:1,count:5},8:{type:1,count:1}})),true);
 const overspent=new FieldBattle({player:[{type:0,count:6},{type:1,count:4}],playerCap:10});
 assert.equal(overspent.deployFormation(nineSlots({0:{type:0,count:5},8:{type:0,count:2}})),false);
});

test('redeploying preserves all roster statistics, is deterministic, and keeps reserves out until casualties',()=>{
 const args={player:[{type:0,count:6,merc:3,skill:2,level:4},{type:1,count:4,merc:1,skill:1,level:3}],enemy:[{type:2,count:15}],playerCap:8,seed:7319};
 const first=new FieldBattle(args),second=new FieldBattle(args);
 const final=nineSlots({0:{type:0,count:2},8:{type:0,count:1}});
 assert.ok(first.deployFormation(nineSlots({2:{type:1,count:2}})));
 assert.ok(first.deployFormation(final));
 assert.ok(second.deployFormation(final));
 assert.deepEqual(first.units,second.units);
 assert.equal(first.seed,second.seed);
 assert.equal(first.nextId,second.nextId);
 assert.equal(first.summary().survivors.find(row=>row.type===0).merc,3);
 assert.equal(first.summary().survivors.find(row=>row.type===1).merc,1);
 assert.ok(friendly(first).every(unit=>unit.level===4&&unit.skill===2));
 assert.ok(first.start());
 assert.equal(first.deployFormation(final),false);
 first.advance(.1);
 assert.deepEqual(first.summary().active,[3,15]);
 assert.equal(first.summary().reserve[0],7);
 assert.deepEqual([...first.participatingTypes],[0]);
 friendly(first)[0].hp=0;
 for(let i=0;i<10;i++)first.advance(.1);
 const after=first.summary();
 assert.equal(after.active[0],3);
 assert.equal(after.reserve[0],6);
 assert.equal(after.dead[0],1);
 assert.equal(new Set(first.units.map(unit=>unit.id)).size,first.units.length);
});
