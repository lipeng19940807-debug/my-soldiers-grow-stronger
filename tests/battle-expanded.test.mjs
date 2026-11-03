import test from 'node:test';
import assert from 'node:assert/strict';
import {Battle, fresh, unitAvailable, UNITS, LEVELS} from '../src/game.js';
import {learnNode} from '../src/progression.js';

const profile=()=>{const p=fresh();p.gold=10000;p.cleared=[1,2,3];p.branch='fusion';return p};
test('old schema and both legacy routes remain valid, new route nodes unlock independently',()=>{
 const p=profile();assert.ok([0,1,2,3,4,5,6,7].every(i=>unitAvailable(p,i)));assert.equal(UNITS[0].name,'棍棒勇士');assert.equal(UNITS[1].name,'投石手');assert.equal(UNITS[2].name,'木盾卫');
 delete p.branch;p.progression={learned:['craft','fire','meditation','cultivation']};assert.equal(unitAvailable(p,6),true);assert.equal(unitAvailable(p,7),false);
 p.progression.learned.push('ranged','metallurgy','firearms');assert.equal(unitAvailable(p,7),true);assert.equal(p.schema,1);
});
test('seeded terrain is repeatable, neutral, and distinct across seeds',()=>{
 const a=new Battle(1,fresh(),'a',{seed:20}),b=new Battle(1,fresh(),'b',{seed:20}),c=new Battle(1,fresh(),'c',{seed:21});
 assert.deepEqual(a.covers,b.covers);assert.notDeepEqual(a.covers,c.covers);assert.ok(a.covers.every(v=>v.owner==='neutral'));
});
test('preset enemies are visible, idempotent, and can be prepared while paused',()=>{
 let b=new Battle(8,fresh());b.paused=true;assert.ok(b.prepareEnemies());assert.equal(b.paused,true);assert.ok(b.units.length>0&&b.units.every(u=>u.side===1));let count=b.units.length;assert.equal(b.prepareEnemies(),false);assert.equal(b.units.length,count);
});
test('three player covers can be moved, rotated and removed with safe spacing',()=>{
 const b=new Battle(1,fresh(),'a',{seed:3});assert.equal(b.placeCover(110,200),false);assert.equal(b.placeCover(700,200),false);
 const one=b.placeCover(250,50),two=b.placeCover(250,200),three=b.placeCover(250,350);assert.ok(one&&two&&three);assert.equal(b.placeCover(350,50),false);assert.equal(b.moveCover(one.id,two.x,two.y,1),false);
 assert.ok(b.moveCover(one.id,340,50,Math.PI/2));assert.equal(one.angle,Math.PI/2);assert.ok(b.removeCover(three.id));assert.equal(b.removeCover(three.id),false);b.step(.1);assert.equal(b.moveCover(one.id,260,50),false);assert.equal(b.removeCover(one.id),false);
});
test('cover angles, shield armor, scout bonus and splash are meaningful',()=>{
 const b=new Battle(1,profile(),'x',{seed:5});b.covers=[];b.initial(1,200);b.spawn(2,1,200);const [a,v]=b.units;a.x=500;v.x=400;const hp=v.hp;let d=b.damage(a,v);assert.equal(d.damage,a.atk*.75);assert.equal(v.hp,hp-d.damage);
 a.type=5;d=b.damage(a,v);assert.equal(d.damage,a.atk);v.type=1;d=b.damage(a,v);assert.equal(d.damage,a.atk*1.35);
 b.covers=[{id:1,x:400,y:220,hp:100,maxHp:100,angle:Math.PI/2}];a.type=1;a.x=400;a.y=300;v.x=400;v.y=200;d=b.damage(a,v);assert.ok(d.absorbed>0);
});
test('healers restore allies and grenadiers hit clustered enemies',()=>{
 let b=new Battle(1,profile());b.enemyClock=999;b.initial(6,200);b.initial(0,220);let [healer,ally]=b.units;ally.hp-=50;healer.clock=0;for(let i=0;i<20&&ally.hp<=ally.maxHp-50;i++)b.step(.1);assert.ok(ally.hp>ally.maxHp-50);assert.ok(b.effects.some(e=>e.heal>0));
 b=new Battle(1,profile());b.enemyClock=999;b.covers=[];b.initial(7,200);b.spawn(0,1,200);b.spawn(0,1,220);const [gun,e1,e2]=b.units;gun.x=400;e1.x=e2.x=500;gun.clock=0;for(let i=0;i<20&&e1.hp===e1.maxHp;i++)b.step(.1);assert.ok(e1.hp<e1.maxHp);assert.ok(e2.hp<e2.maxHp);
});
test('waypoints apply to future reinforcements only; stage patterns vary',()=>{
 const b=new Battle(1,profile());b.initial(0,200);assert.ok(b.setRally(500,90));assert.ok(b.spawn(0,0,200));assert.deepEqual(b.units[1].waypoint,{x:500,y:90});assert.equal(b.units[0].waypoint,null);assert.equal(b.setRally(1700,20),false);assert.ok(new Set(LEVELS.map(l=>l.pattern.join(','))).size>=8);
});
test('consumables settle exactly once and never turn negative',async()=>{
 const {reward}=await import('../src/game.js');const p=fresh(),b=new Battle(1,p,'items');assert.ok(b.useItem('crate'));b.result='lose';reward(p,b);assert.equal(p.items.crate,0);assert.equal(reward(p,b),null);assert.equal(p.items.crate,0);
});
test('hurt soldiers retreat to cover, time out and advance with cooldown',()=>{
 const b=new Battle(1,profile(),'t',{seed:1});b.enemyClock=999;b.covers=[{id:0,x:330,y:200,hp:120,maxHp:120,angle:0}];b.initial(0,200);b.spawn(0,1,200);let [a,e]=b.units;a.x=400;a.hp=a.maxHp*.5;e.x=550;
 b.step(.1);assert.equal(a.tactic,'retreat');assert.ok(b.events.some(e=>e.kind==='retreat'));assert.ok(a.retreatCooldown>0);
 for(let i=0;i<35;i++)b.step(.1);assert.notEqual(a.tactic,'retreat');assert.ok(a.retreatCooldown>0);
});
test('three allies rally, shout, charge and return to advancing',()=>{
 const b=new Battle(1,profile(),'t',{seed:1});b.enemyClock=999;b.covers=[];for(let i=0;i<3;i++){b.initial(0,180+i*20);b.units.at(-1).x=400}b.spawn(2,1,200);let enemy=b.units.at(-1);enemy.x=610;enemy.hp=enemy.maxHp=10000;
 b.step(.1);assert.ok(b.units.slice(0,3).every(u=>u.tactic==='rally'));
 for(let i=0;i<13;i++)b.step(.1);assert.ok(b.units.slice(0,3).every(u=>u.tactic==='shout'));
 for(let i=0;i<8;i++)b.step(.1);assert.ok(b.units.slice(0,3).every(u=>u.tactic==='charge'));assert.ok(b.events.some(e=>e.kind==='charge'));
 for(let i=0;i<25;i++)b.step(.1);assert.ok(b.units.slice(0,3).every(u=>u.tactic==='advance'));assert.ok(b.units[0].tacticCooldown>0);
});
test('shield counters charge and a broken group cannot charge',()=>{
 const b=new Battle(1,profile());b.enemyClock=999;b.covers=[];b.initial(0,200);b.spawn(2,1,200);let [a,e]=b.units;a.tactic='charge';let hit=b.damage(a,e);assert.ok(Math.abs(hit.damage-a.atk*1.2*.7)<1e-8);assert.ok(b.events.some(x=>x.kind==='counter'));
 const c=new Battle(1,profile());c.enemyClock=999;c.covers=[];for(let i=0;i<3;i++){c.initial(0,180+i*20);c.units.at(-1).x=400}c.spawn(0,1,200);c.units.at(-1).x=600;c.step(.1);c.units[2].hp=0;for(let i=0;i<13;i++)c.step(.1);assert.equal(c.units[0].tactic,'advance');assert.equal(c.units[1].tactic,'advance');
});
test('no-cover hurt soldier keeps advancing; loadout limits deployment',()=>{
 const p=profile();p.loadout=[0,1,2];const b=new Battle(1,p,'advance',{seed:42});b.enemyClock=999;b.covers=[];assert.equal(b.initial(5),false);assert.ok(b.initial(0,200));assert.ok(b.spawn(0,1,200));const [a,e]=b.units;a.x=400;a.hp=a.maxHp*.4;e.x=650;const start=a.x;for(let i=0;i<15;i++)b.step(.1);assert.equal(a.tactic,'advance');assert.ok(a.x>start);assert.ok(Number.isFinite(a.x)&&Number.isFinite(a.y));
});
test('three soldiers form distinct triangle slots and remain separate while charging',()=>{
 const b=new Battle(1,profile(),'formation',{seed:7});b.enemyClock=999;b.covers=[];
 for(let i=0;i<3;i++){b.initial(0,200);b.units.at(-1).x=400}
 b.spawn(2,1,200);const enemy=b.units.at(-1);enemy.x=620;enemy.hp=enemy.maxHp=10000;
 const team=b.units.slice(0,3);b.step(.1);
 assert.equal(new Set(team.map(u=>`${u.rallyPoint.x},${u.rallyPoint.y}`)).size,3);
 const minDistance=()=>Math.min(...[[0,1],[0,2],[1,2]].map(([i,j])=>Math.hypot(team[i].x-team[j].x,team[i].y-team[j].y)));
 for(let i=0;i<13;i++)b.step(.1);
 assert.ok(team.every(u=>u.tactic==='shout'));assert.ok(minDistance()>43,`shout spacing ${minDistance()}`);
 for(let i=0;i<8;i++)b.step(.1);assert.ok(team.every(u=>u.tactic==='charge'));
 for(let i=0;i<20;i++){b.step(.1);assert.ok(minDistance()>39,`charge spacing ${minDistance()}`)}
 for(let i=0;i<7;i++)b.step(.1);assert.ok(team.every(u=>u.tactic==='advance'));
});
