import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle} from '../src/field-battle.js';
import {moveFieldUnit} from '../src/field-geometry.js';
import {FieldSpatial,visitFieldNeighbors} from '../src/field-spatial.js';
import {chapter5Nearby} from '../src/chapter5-battle.js';

test('384-radius acquisition covers a fourth cell and rejects out-of-range diagonals',()=>{
 const grid=new FieldSpatial(4320);
 const probe={x:191,y:220};
 const target={id:1,x:575,y:220,hp:1,side:1},outside={id:2,x:575,y:221,hp:1,side:1};
 grid.rebuild([outside,target]);
 assert.equal(grid.nearestTarget(1,probe),target);
 target.hp=0;
 assert.equal(grid.nearestTarget(1,probe),null);
});

test('movement updates the same grid used by healing and area hits between AI polls',()=>{
 const b=new FieldBattle({player:[{type:6,count:1},{type:0,count:1}],enemy:[{type:0,count:1}]});
 b.start();
 const medic=b.units.find(u=>u.type===6),ally=b.units.find(u=>!u.side&&u!==medic);
 Object.assign(medic,{x:260,y:400,clock:0});
 Object.assign(ally,{x:90,y:400,hp:10});
 b.updateTargets();
 const grid=b.spatial;
 moveFieldUnit(b,ally,{x:270,y:400},.1,1800);
 assert.equal(b.spatial,grid);
 assert.deepEqual(chapter5Nearby(b,0,{x:270,y:400},3),[ally]);
 assert.deepEqual(chapter5Nearby(b,0,{x:90,y:400},3),[]);
 assert.ok(b.support(medic));
 ally.hp=0;
 const hits=[];
 visitFieldNeighbors(b,0,ally,3,u=>hits.push(u));
 assert.deepEqual(hits,[]);
});

test('each distant wing chooses the nearest living opposing squad and switches when it falls',()=>{
 const b=new FieldBattle({wideField:true,terrain:'bridge',player:[{type:0,count:2}],enemy:[{type:0,count:4}]});
 const [north,south]=b.units.filter(u=>!u.side);
 Object.assign(north,{x:1300,y:1030,squad:0});
 Object.assign(south,{x:1300,y:1750,squad:1});
 const enemies=b.units.filter(u=>u.side);
 for(const [i,u] of enemies.entries())Object.assign(u,{x:2910+(i%2)*20,y:i<2?1030:1750,squad:i<2?0:1});
 b.start();b.step(1/60);
 assert.equal(north.targetId,null);
 assert.equal(south.targetId,null);
 assert.equal(north.advanceGoal.y,1030);
 assert.equal(south.advanceGoal.y,1750);
 assert.ok(south.x>1300);
 assert.equal(south.y,1750);
 enemies[2].hp=enemies[3].hp=0;
 b.updateTargets();
 assert.equal(south.advanceGoal.y,1030);
 assert.equal(b.enemySquadCenters.has(1),false);
});

test('chapter five reuses the AI-built index between fixed simulation ticks',()=>{
 const b=new FieldBattle({player:[{type:33,count:3}],enemy:[{type:32,count:3}]});
 b.start();b.step(1/60);
 const grid=b.spatial,rebuild=grid.rebuild.bind(grid);
 let count=0;
 grid.rebuild=units=>{count++;rebuild(units)};
 for(let i=0;i<60;i++)b.step(1/60);
 assert.equal(grid,b.spatial);
 assert.ok(count>=4&&count<=5,`rebuilt ${count} times in one second`);
});
