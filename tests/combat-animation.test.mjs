import test from 'node:test';
import assert from 'node:assert/strict';
import {Battle,fresh,UNITS,ATTACK_MOTIONS} from '../src/game.js';

function arena(type=1,targetType=0,{side=0,base=false}={}){
 const p=fresh();p.branch='fusion';p.cleared=[1,2,3];
 const b=new Battle(1,p,'animation',{seed:20});b.enemyClock=9999;b.covers=[];
 b.spawn(type,side,200,true);const source=b.units.at(-1);source.x=side?1300:500;
 let target=null;
 if(!base){b.spawn(targetType,1-side,200,true);target=b.units.at(-1);target.x=source.x+(side?-1:1)*(UNITS[type].range-8);target.hp=target.maxHp=1000}
 for(const u of b.units){u.clock=9999;u.tactic='shout';u.tacticTimer=9999}
 return {b,source,target};
}
function advance(b,seconds){const end=b.time+seconds;while(b.time<end-1e-10)b.step(Math.min(.01,end-b.time))}
function release(b,source,target,options){const action=b.startAttack(source,target,options);assert.ok(action);advance(b,action.windup);return {action,shot:b.projectiles[0]}}
const almost=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`);

test('eight unit actions expose distinct poses and unchanged combat tuning',()=>{
 assert.deepEqual(UNITS.slice(0,8).map(u=>[u.atk,u.range,u.rate]),[[25,34,.9],[19,260,1.1],[17,36,1.05],[32,290,1.1],[17,310,.48],[22,30,.8],[12,205,1.35],[29,245,1.8]]);
 for(let type=0;type<8;type++){
  const {b,source,target}=arena(type);const heal=type===6;
  if(heal){target.side=source.side;target.hp-=60}
  const action=b.startAttack(source,target,{heal});
  assert.equal(action.kind,['club','throw','shield','spirit','shot','stab','heal','bomb'][type]);
  assert.equal(action.phase,'windup');assert.equal(source.attackTimer,action.duration);
  assert.equal(source.attackDuration,action.duration);assert.equal(action.targetId,target.id);
  assert.equal(b.projectiles.length,0);
  advance(b,action.duration+.8);assert.equal(source.action,null);assert.equal(source.attackTimer,0);
 }
});

test('all ranged types wait for release and flight, hit once, and flash only on impact',()=>{
 for(const type of [1,3,4,6,7]){
  const {b,source,target}=arena(type);const before=target.hp;
  const action=b.startAttack(source,target);
  advance(b,action.windup-.001);assert.equal(target.hp,before);assert.equal(b.projectiles.length,0);assert.equal(target.flash,0);
  advance(b,.001);assert.equal(b.projectiles.length,1);assert.equal(target.hp,before);
  const shot=b.projectiles[0];assert.ok(shot.duration>0);assert.equal(shot.kind,ATTACK_MOTIONS[type].kind);
  advance(b,shot.duration-.001);assert.equal(target.hp,before);assert.equal(target.flash,0);
  assert.ok(shot.progress>0&&shot.progress<1);
  advance(b,.001);almost(target.hp,before-source.atk);assert.equal(b.projectiles.length,0);assert.equal(target.flash,.1);
  assert.ok(b.effects.some(e=>e.kind==='impact'&&e.damage===Math.round(source.atk)&&e.life===e.totalLife));
  const after=target.hp;advance(b,2);assert.equal(target.hp,after);assert.equal(b.effects.length,0);
 }
});

test('melee has windup and local impacts rather than projectiles or screen-length beams',()=>{
 for(const type of [0,2,5]){
  const {b,source,target}=arena(type);const hp=target.hp;const action=b.startAttack(source,target);
  advance(b,action.windup-.001);assert.equal(target.hp,hp);
  advance(b,.001);almost(target.hp,hp-source.atk);assert.equal(b.projectiles.length,0);
  assert.ok(b.effects.every(e=>e.x===e.toX&&e.y===e.toY));
  advance(b,.8);almost(target.hp,hp-source.atk);
 }
});

test('stones and bombs arc, gunshots stay flat, and visual positions match elapsed flight',()=>{
 for(const type of [1,4,7]){
  const {b,source,target}=arena(type);const {shot}=release(b,source,target);
  assert.deepEqual(shot.start,{x:source.x,y:source.y});advance(b,shot.duration/2);
  almost(shot.progress,.5);almost(shot.x,(shot.fromX+shot.toX)/2);almost(shot.y,200);
  if(type===4)assert.equal(shot.z,0);else assert.ok(shot.z>50);
  assert.ok(Number.isFinite(shot.elapsed));assert.equal(shot.age,shot.elapsed);
 }
});

test('moving targets update endpoints but never extend the fixed hit deadline',()=>{
 const {b,source,target}=arena(1);const {shot}=release(b,source,target);const hp=target.hp;
 advance(b,shot.duration/3);target.x+=110;target.y+=80;
 advance(b,shot.duration/3);assert.equal(shot.toX,target.x);assert.equal(shot.toY,target.y);assert.deepEqual(shot.end,{x:target.x,y:target.y});assert.equal(target.hp,hp);
 advance(b,shot.duration/3);almost(target.hp,hp-source.atk);assert.equal(b.projectiles.length,0);
 const hit=b.effects.find(e=>e.kind==='impact');assert.equal(hit.x,target.x);assert.equal(hit.y,target.y);
});

test('melee misses if either participant moves out of its unchanged range during windup',()=>{
 for(const moved of ['source','target']){
  const ctx=arena(0);const {b,source,target}=ctx;const hp=target.hp;const action=b.startAttack(source,target);
  ctx[moved].y+=100;advance(b,action.duration);assert.equal(target.hp,hp);assert.equal(b.effects.length,0);
 }
});

test('dead or removed targets cancel in-flight attacks without retargeting or splash',()=>{
 for(const removed of [false,true]){
  const {b,source,target}=arena(7);b.spawn(0,1,210,true);const other=b.units.at(-1);other.x=target.x;other.clock=9999;other.tactic='shout';other.tacticTimer=9999;
  const hp=other.hp;const {shot}=release(b,source,target);
  if(removed)b.units=b.units.filter(u=>u!==target);else target.hp=0;
  advance(b,shot.duration+.1);assert.equal(other.hp,hp);assert.equal(b.projectiles.length,0);assert.equal(b.pendingAttacks.length,0);assert.ok(!b.effects.some(e=>e.kind==='blast'));
 }
});

test('death before release cancels, while launched projectiles survive their source',()=>{
 let ctx=arena(3),hp=ctx.target.hp;const action=ctx.b.startAttack(ctx.source,ctx.target);ctx.source.hp=0;advance(ctx.b,action.duration+1);assert.equal(ctx.target.hp,hp);assert.equal(ctx.b.projectiles.length,0);assert.equal(ctx.b.pendingAttacks.length,0);
 ctx=arena(3);hp=ctx.target.hp;const atk=ctx.source.atk,{shot}=release(ctx.b,ctx.source,ctx.target);ctx.source.hp=0;advance(ctx.b,shot.duration);almost(ctx.target.hp,hp-atk);assert.equal(ctx.b.projectiles.length,0);
});

test('simultaneous projectiles cannot hit or count the same dead target twice',()=>{
 const {b,source,target}=arena(4);target.hp=1;
 b.startAttack(source,target);b.startAttack(source,target);advance(b,1);
 assert.equal(b.kills,1);almost(target.hp,1-source.atk);assert.equal(b.projectiles.length,0);assert.equal(b.pendingAttacks.length,0);
 advance(b,1);assert.equal(b.kills,1);
});

test('base damage is also delayed, resolves once, and has no unit-only charge bonus',()=>{
 for(const side of [0,1])for(const type of [0,1,3,4,5,6,7]){
  const {b,source}=arena(type,0,{side,base:true});const targetBase=1-side;
  source.x=side?70+UNITS[type].range:1730-UNITS[type].range;source.tactic='charge';source.tacticTimer=9999;
  const hp=b.base[targetBase],atk=source.atk;const action=b.startAttack(source);source.tactic='shout';
  advance(b,action.windup-.001);assert.equal(b.base[targetBase],hp);
  advance(b,.001);if(ATTACK_MOTIONS[type].speed){assert.equal(b.base[targetBase],hp);advance(b,b.projectiles[0].duration)}
  almost(b.base[targetBase],hp-atk);assert.ok(b.effects.some(e=>e.targetBase===targetBase));advance(b,1);almost(b.base[targetBase],hp-atk);
 }
});

test('healing arrives once, clamps to missing health, and never revives a casualty',()=>{
 for(const dies of [false,true]){
  const {b,source,target}=arena(6);target.side=source.side;target.hp=target.maxHp-60;const {shot}=release(b,source,target,{heal:true});
  assert.equal(target.hp,target.maxHp-60);target.hp=dies?0:target.maxHp-7;
  advance(b,shot.duration);
  if(dies){assert.equal(target.hp,0);assert.ok(!b.effects.some(e=>e.heal))}
  else{assert.equal(target.hp,target.maxHp);assert.equal(target.healFlash,.18);assert.equal(b.effects.find(e=>e.kind==='heal').heal,7)}
  const hp=target.hp;advance(b,1);assert.equal(target.hp,hp);
 }
});

test('bomb direct damage and radius-65 splash resolve together with exactly one blast',()=>{
 const {b,source,target}=arena(7);b.spawn(0,1,200,true);const near=b.units.at(-1);near.x=target.x+60;near.clock=9999;near.tactic='shout';near.tacticTimer=9999;
 b.spawn(0,1,200,true);const far=b.units.at(-1);far.x=target.x+66;far.clock=9999;far.tactic='shout';far.tacticTimer=9999;
 const hp=[target.hp,near.hp,far.hp],{shot}=release(b,source,target);
 advance(b,shot.duration-.001);assert.deepEqual([target.hp,near.hp,far.hp],hp);
 advance(b,.001);almost(target.hp,hp[0]-source.atk);almost(near.hp,hp[1]-source.atk*.45);assert.equal(far.hp,hp[2]);
 assert.equal(b.effects.filter(e=>e.kind==='blast').length,1);assert.equal(b.effects.filter(e=>e.kind==='impact'&&e.damage>0).length,2);
});

test('source attack and charge snapshot survive movement while live cover and armor apply at hit',()=>{
 const {b,source,target}=arena(3,2);source.tactic='charge';source.tacticTimer=9999;
 const initial=source.atk,hp=target.hp,action=b.startAttack(source,target);source.atk=900;source.tactic='shout';advance(b,action.windup);
 const shot=b.projectiles[0];b.covers=[{id:99,x:target.x-20,y:target.y,hp:120,maxHp:120,angle:0}];
 source.x=target.x+80;advance(b,shot.duration);
 const raw=initial*1.2*.7*.75,absorbed=raw*.6*.5;
 almost(target.hp,hp-(raw-absorbed));almost(b.covers[0].hp,120-absorbed);
 const hit=b.effects.find(e=>e.kind==='impact');assert.equal(hit.covered,true);almost(hit.absorbed,absorbed);assert.equal(hit.coverId,99);assert.equal(target.flash,.1);
});

test('pause freezes attacks, flight and effects; finished battles do not settle remaining shots',()=>{
 const {b,source,target}=arena(1);const {shot}=release(b,source,target);advance(b,shot.duration/2);
 const state=[b.time,shot.elapsed,shot.progress,shot.x,shot.z,target.hp,source.attackTimer];b.paused=true;b.step(.1);assert.deepEqual([b.time,shot.elapsed,shot.progress,shot.x,shot.z,target.hp,source.attackTimer],state);
 b.paused=false;advance(b,shot.duration/2);const hp=target.hp;b.startAttack(source,target);b.result='win';b.step(.1);assert.equal(target.hp,hp);
});

test('normal AI keeps original cooldown rates and initiates real action state',()=>{
 for(const type of [0,1,2,3,4,5,7]){
  const {b,source,target}=arena(type);source.tactic='advance';source.clock=0;target.hp=target.maxHp=10000;
  b.step(.01);const first=source.action.id;almost(source.clock,UNITS[type].rate);
  advance(b,UNITS[type].rate-.02);assert.equal(b.attackId,first+1);
  advance(b,.03);assert.equal(b.attackId,first+2);
 }
});
