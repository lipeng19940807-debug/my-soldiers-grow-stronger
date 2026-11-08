import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle} from '../src/field-battle.js';

const army=count=>[{type:0,count,level:1}];
const active=(battle,side)=>battle.units.filter(unit=>unit.side===side&&unit.hp>0);
const freeze=battle=>{for(const unit of battle.units){unit.speed=0;unit.atk=0}};
const casualties=(battle,side,count)=>{
 const removed=active(battle,side).slice(0,count);
 assert.equal(removed.length,count);
 for(const unit of removed)unit.hp=0;
 return removed;
};
const assertConserved=battle=>{
 const summary=battle.summary();
 for(const side of [0,1]){
  assert.equal(summary.active[side]+summary.reserve[side]+summary.dead[side],summary.initial[side]);
  assert.ok(summary.active[side]<=500);
  assert.ok(summary.active[side]<=(side?battle.enemyCap:battle.playerCap));
 }
};
const advanceFrozen=(battle,ticks)=>{
 for(let i=0;i<ticks;i++){
  freeze(battle);
  battle.advance(1/60);
  assertConserved(battle);
 }
};

test('default independent limits field all 80 versus 300 soldiers in either orientation',()=>{
 for(const [player,enemy] of [[80,300],[300,80]]){
  const battle=new FieldBattle({player:army(player),enemy:army(enemy)});
  assert.equal(battle.playerCap,500);
  assert.equal(battle.enemyCap,500);
  assert.deepEqual(battle.summary().active,[player,enemy]);
  assert.deepEqual(battle.summary().reserve,[0,0]);
  assertConserved(battle);
 }
});

test('default limits field 500 versus 500 with no artificial reserves',()=>{
 const battle=new FieldBattle({player:army(500),enemy:army(500)});
 assert.deepEqual(battle.summary().active,[500,500]);
 assert.deepEqual(battle.summary().reserve,[0,0]);
 assert.ok(battle.units.every(unit=>unit.x>0&&unit.x<1600&&unit.y>0&&unit.y<900));
 assertConserved(battle);
});

test('800 versus 900 keeps separate reserves and replaces only each side\'s casualties',()=>{
 const battle=new FieldBattle({player:army(800),enemy:army(900)});
 assert.deepEqual(battle.summary().active,[500,500]);
 assert.deepEqual(battle.summary().reserve,[300,400]);
 battle.start();
 casualties(battle,0,37);
 casualties(battle,1,63);
 advanceFrozen(battle,1);
 assert.deepEqual(battle.summary().active,[500,500]);
 assert.deepEqual(battle.summary().reserve,[263,337]);
 assert.deepEqual(battle.summary().dead,[37,63]);

 casualties(battle,0,300);
 casualties(battle,1,400);
 advanceFrozen(battle,1);
 assert.deepEqual(battle.summary().active,[200,100]);
 assert.deepEqual(battle.summary().reserve,[263,337]);
 advanceFrozen(battle,61);
 assert.deepEqual(battle.summary().active,[463,437]);
 assert.deepEqual(battle.summary().reserve,[0,0]);
 assert.deepEqual(battle.summary().dead,[337,463]);
 assert.equal(battle.result,null);
 assert.equal(battle.summary().survivors.reduce((total,row)=>total+row.count,0),463);

 casualties(battle,0,463);
 advanceFrozen(battle,1);
 assert.equal(battle.result,'lose');
 assert.deepEqual(battle.summary().active,[0,437]);
 assert.deepEqual(battle.summary().dead,[800,463]);
 advanceFrozen(battle,65);
 assert.deepEqual(battle.summary().active,[0,437]);
});

test('75 percent player deployment fields 60 versus 300 and cannot restrict enemy replacements',()=>{
 const battle=new FieldBattle({player:army(80),enemy:army(300),playerCap:Math.floor(80*.75)});
 assert.deepEqual(battle.summary().active,[60,300]);
 assert.deepEqual(battle.summary().reserve,[20,0]);
 battle.start();
 casualties(battle,0,7);
 casualties(battle,1,13);
 advanceFrozen(battle,1);
 assert.deepEqual(battle.summary().active,[60,287]);
 assert.deepEqual(battle.summary().reserve,[13,0]);
 assert.deepEqual(battle.summary().dead,[7,13]);

 const largeEnemy=new FieldBattle({player:army(80),enemy:army(900),playerCap:60});
 assert.deepEqual(largeEnemy.summary().active,[60,500]);
 assert.deepEqual(largeEnemy.summary().reserve,[20,400]);
 largeEnemy.start();
 casualties(largeEnemy,1,31);
 advanceFrozen(largeEnemy,1);
 assert.deepEqual(largeEnemy.summary().active,[60,500]);
 assert.deepEqual(largeEnemy.summary().reserve,[20,369]);
 assert.deepEqual(largeEnemy.summary().dead,[0,31]);
});

test('legacy shared initialCap works and explicit side limits override it independently',()=>{
 const args={player:army(180),enemy:army(300),initialCap:100};
 const legacy=new FieldBattle(args);
 assert.equal(legacy.initialCap,100);
 assert.deepEqual(legacy.summary().active,[100,100]);
 assert.deepEqual(legacy.summary().reserve,[80,200]);
 assert.deepEqual(new FieldBattle({...args,playerCap:60}).summary().active,[60,100]);
 assert.deepEqual(new FieldBattle({...args,enemyCap:250}).summary().active,[100,250]);
 assert.deepEqual(new FieldBattle({...args,playerCap:60,enemyCap:500}).summary().active,[60,300]);
});

test('independent limits are integer counts and hard-capped at 500 per side',()=>{
 const args={player:army(800),enemy:army(900)};
 for(const caps of [{playerCap:800,enemyCap:900},{initialCap:900},{playerCap:Infinity,enemyCap:Infinity}]){
  const battle=new FieldBattle({...args,...caps});
  assert.deepEqual(battle.summary().active,[500,500]);
  assert.deepEqual(battle.summary().reserve,[300,400]);
  assertConserved(battle);
 }
 assert.deepEqual(new FieldBattle({...args,playerCap:60.9,enemyCap:300.9}).summary().active,[60,300]);
});

test('zero or tiny armies never acquire phantom soldiers from the deployment limit',()=>{
 for(const [player,enemy,result] of [[0,300,'lose'],[80,0,'win'],[0,0,'lose']]){
  const battle=new FieldBattle({player:army(player),enemy:army(enemy),playerCap:60});
  assert.deepEqual(battle.summary().active,[Math.min(player,60),enemy]);
  assert.equal(battle.start(),true);
  assert.equal(battle.result,result);
  const before=battle.summary();
  advanceFrozen(battle,65);
  assert.deepEqual(battle.summary(),before);
 }
 const tiny=new FieldBattle({player:army(1),enemy:army(7)});
 assert.deepEqual(tiny.summary().active,[1,7]);
 assert.deepEqual(tiny.summary().reserve,[0,0]);
 assertConserved(tiny);
});

test('formation rows and spacing use each side\'s cap without leaking to its opponent',()=>{
 const independent=new FieldBattle({player:army(100),enemy:army(300),playerCap:60});
 const smallReference=new FieldBattle({player:army(100),enemy:[],initialCap:60});
 const largeReference=new FieldBattle({player:[],enemy:army(300),initialCap:500});
 const positions=(battle,side)=>active(battle,side).map(({x,y})=>({x,y}));
 assert.deepEqual(positions(independent,0),positions(smallReference,0));
 assert.deepEqual(positions(independent,1),positions(largeReference,1));
 assert.ok(independent.units.every(unit=>unit.x>0&&unit.x<1600&&unit.y>0&&unit.y<900));
});

test('mixed armies preserve types, levels, skills and mercenaries through independent replenishment',()=>{
 const player=[{type:0,count:370,level:2,skill:1,merc:20},{type:1,count:220,level:3,skill:2,merc:10},{type:2,count:120,level:4},{type:29,count:90,level:5,skill:3,merc:4}];
 const enemy=[{type:0,count:400,level:3},{type:1,count:300,level:2,skill:1},{type:2,count:200,level:4,merc:12}];
 const battle=new FieldBattle({player,enemy,playerCap:75,enemyCap:320,seed:42});
 const key=unit=>`${unit.type}:${unit.level}:${unit.skill}:${Boolean(unit.merc)}`;
 const inventory=units=>{
  const counts=new Map();
  for(const unit of units)counts.set(key(unit),(counts.get(key(unit))||0)+1);
  return [...counts].sort(([a],[b])=>a.localeCompare(b));
 };
 const living=side=>[...active(battle,side),...battle.reserves[side]];
 const original=[inventory(living(0)),inventory(living(1))];
 const dead=[[],[]];
 assert.deepEqual(battle.summary().active,[75,320]);
 assert.deepEqual(battle.summary().reserve,[725,580]);
 assert.equal(battle.summary().survivors.reduce((total,row)=>total+row.merc,0),34);
 battle.start();
 for(let wave=0;wave<3;wave++){
  dead[0].push(...casualties(battle,0,19));
  dead[1].push(...casualties(battle,1,43));
  advanceFrozen(battle,65);
  assert.deepEqual(battle.summary().active,[75,320]);
  assert.deepEqual(battle.summary().reserve,[725-19*(wave+1),580-43*(wave+1)]);
  for(const side of [0,1])assert.deepEqual(inventory([...living(side),...dead[side]]),original[side]);
 }
 const survivingMercenaries=living(0).filter(unit=>unit.merc).length;
 assert.equal(battle.summary().survivors.reduce((total,row)=>total+row.merc,0),survivingMercenaries);
});
