import test from 'node:test';
import assert from 'node:assert/strict';
import {Battle,fresh,COVER_GEOMETRY,coverBlocks,TACTICS} from '../src/game.js';
const cover=(id,x,y=200,angle=0)=>({id,x,y,angle,hp:120,maxHp:120});
const advance=(b,n)=>{for(let i=0;i<n;i++)b.step(.05)};
function scenario(side=0,type=1){
 const p=fresh();p.branch='fusion';p.cleared=[1,2,3];
 const b=new Battle(1,p,'cover',{seed:30});b.enemyClock=9999;
 b.covers=[cover(1,side?950:850),cover(2,side?1100:700)];
 b.spawn(type,side,200,true);b.spawn(1,1-side,200,true);const [u,threat]=b.units;
 u.x=side?1000:800;u.hp=u.maxHp*.5;u.clock=9999;threat.x=side?850:950;threat.clock=9999;threat.tactic='shout';threat.tacticTimer=9999;
 return {b,u,threat};
}
function reachHold(b,u){for(let i=0;i<61&&u.tactic!=='cover';i++)b.step(.05);assert.equal(u.tactic,'cover')}

test('both armies choose rearward safe cover instead of a nearer forward obstacle',()=>{
 for(const side of [0,1]){
  const {b,u,threat}=scenario(side),start=u.x,rear=side?1:-1;b.step(.05);
  assert.equal(u.tactic,'retreat');assert.equal(u.coverId,2);assert.ok((u.x-start)*rear>0);assert.ok((u.retreatPoint.x-start)*rear>8);
  assert.ok(Math.hypot(u.retreatPoint.x-threat.x,u.retreatPoint.y-threat.y)>Math.hypot(start-threat.x,200-threat.y));
  assert.ok(coverBlocks(b.covers[1],threat,u.retreatPoint));assert.equal(u.retreatCooldown,TACTICS.retreatCooldown);
 }
});

test('retreat routes bend around cover without crossing it, then enter a short hold',()=>{
 for(const side of [0,1])for(const type of [0,1,2]){
  const {b,u}=scenario(side,type);let turned=false;
  for(let i=0;i<61;i++){
   b.step(.05);if(Math.abs(u.y-200)>10)turned=true;
   for(const c of b.covers)assert.ok(Math.hypot(u.x-c.x,u.y-c.y)>=COVER_GEOMETRY.clearance-.01,`${side}/${type} clips cover at ${u.x},${u.y}`);
   if(u.tactic==='cover')break;
  }
  assert.ok(turned);assert.equal(u.tactic,'cover');assert.ok(b.events.some(e=>e.kind==='cover'));
  assert.ok(Math.hypot(u.x-u.retreatPoint.x,u.y-u.retreatPoint.y)<5);
 }
});

test('a soldier holds its covered position, can return fire, and resumes after timeout',()=>{
 const {b,u,threat}=scenario();reachHold(b,u);const point={x:u.x,y:u.y};threat.x=900;u.clock=0;
 b.step(.05);assert.equal(u.tactic,'cover');assert.ok(u.action);assert.equal(u.action.kind,'throw');assert.equal(u.x,point.x);assert.equal(u.y,point.y);
 const hp=threat.hp;advance(b,12);assert.ok(threat.hp<hp);assert.equal(u.tactic,'cover');assert.equal(u.x,point.x);assert.equal(u.y,point.y);
 advance(b,31);assert.equal(u.tactic,'advance');assert.ok(u.retreatCooldown>0);assert.equal(u.retreatPoint,null);assert.equal(u.coverId,null);
});

test('destroyed cover, dead threat or a flanking threat release retreat and hold safely',()=>{
 for(const phase of ['retreat','cover'])for(const invalid of ['cover','dead','flank']){
  const {b,u,threat}=scenario();b.step(.05);if(phase==='cover')reachHold(b,u);
  if(invalid==='cover')b.covers[1].hp=0;else if(invalid==='dead')threat.hp=0;else threat.x=600;
  b.step(.05);assert.equal(u.tactic,'advance',`${phase}/${invalid}`);assert.equal(u.retreatPoint,null);assert.equal(u.coverId,null);assert.ok(u.retreatCooldown>0);
 }
});

test('forward-only, absent, destroyed or incorrectly oriented cover does not trigger false retreat',()=>{
 for(const side of [0,1])for(const invalid of ['none','front','destroyed','rotated']){
  const {b,u}=scenario(side);
  if(invalid==='none')b.covers=[];
  if(invalid==='front')b.covers=b.covers.slice(0,1);
  if(invalid==='destroyed'){b.covers=b.covers.slice(1);b.covers[0].hp=0}
  if(invalid==='rotated'){b.covers=b.covers.slice(1);b.covers[0].angle=Math.PI/2}
  b.step(.05);assert.equal(u.tactic,'advance',`${side}/${invalid}`);assert.equal(u.retreatCooldown,0);assert.ok(!b.events.some(e=>e.kind==='retreat'));
 }
});

test('an unreachable retreat always times out without resetting its cooldown',()=>{
 const {b,u}=scenario();b.step(.05);const initial=u.retreatCooldown;
 // Simulate a deployment that later becomes blocked by another obstacle.
 b.covers.push(cover(3,660,170),cover(4,660,230));advance(b,62);
 assert.equal(u.tactic,'advance');assert.equal(u.retreatPoint,null);assert.ok(u.retreatCooldown>0&&u.retreatCooldown<initial);
 for(const key of ['x','y','hp'])assert.ok(Number.isFinite(u[key]));
});

test('finite cover segments reject near misses, parallel shots and cover behind a shooter or target',()=>{
 const c=cover(1,500);
 assert.equal(coverBlocks(c,{x:600,y:200},{x:458,y:200}),true);
 assert.equal(coverBlocks(c,{x:400,y:200},{x:542,y:200}),true);
 assert.equal(coverBlocks(c,{x:600,y:240},{x:458,y:240}),false);
 assert.equal(coverBlocks(c,{x:510,y:100},{x:510,y:300}),false);
 assert.equal(coverBlocks(c,{x:480,y:200},{x:458,y:200}),false);
 assert.equal(coverBlocks(c,{x:600,y:200},{x:542,y:200}),false);
 assert.equal(coverBlocks(c,{x:500,y:200},{x:458,y:200}),false);
 assert.equal(coverBlocks(c,{x:600,y:230},{x:458,y:230}),true);
 c.angle=Math.PI/2;
 assert.equal(coverBlocks(c,{x:500,y:300},{x:500,y:158}),true);
 assert.equal(coverBlocks(c,{x:540,y:300},{x:540,y:158}),false);
 c.hp=0;assert.equal(coverBlocks(c,{x:500,y:300},{x:500,y:158}),false);
});

test('cover absorbs the original 60%, visibly reports absorption and breaks at zero',()=>{
 const {b,u,threat}=scenario();b.covers=[cover(1,700)];u.x=658;u.hp=u.maxHp;threat.x=800;
 const hp=u.hp,atk=threat.atk,hit=b.damage(threat,u);assert.ok(Math.abs(hit.absorbed-atk*.6)<1e-8);assert.ok(Math.abs(u.hp-(hp-atk*.4))<1e-8);
 const effect=b.effects.at(-1);assert.equal(effect.covered,true);assert.equal(effect.coverId,1);assert.equal(effect.absorbed,hit.absorbed);assert.equal(u.flash,.1);
 b.covers[0].hp=1;const broken=b.damage(threat,u);assert.equal(broken.absorbed,1);assert.equal(broken.broken,true);assert.equal(b.covers[0].hp,0);assert.equal(b.effects.at(-1).broken,true);
 assert.equal(b.damage(threat,u).absorbed,0);
});

test('advance and rally use the same collision-safe movement as retreat',()=>{
 for(const tactic of ['advance','rally']){
  const p=fresh(),b=new Battle(1,p,'navigation',{seed:3});b.enemyClock=9999;b.covers=[cover(1,400)];b.initial(0,200);const u=b.units[0];u.x=300;u.clock=9999;
  if(tactic==='rally'){u.tactic='rally';u.tacticTimer=99;u.rallyPoint={x:500,y:200};u.rallyCenter={x:500,y:200};u.rallyGroup=u.id}
  else u.waypoint={x:500,y:200};
  for(let i=0;i<60;i++){b.step(.05);assert.ok(Math.hypot(u.x-400,u.y-200)>=COVER_GEOMETRY.clearance-.01)}
  assert.ok(u.x>450,`${tactic} must route past cover, got ${u.x}`);
 }
});
