import test from 'node:test';
import assert from 'node:assert/strict';
import {Battle,CoverPlanner,COVER_PLACEMENT,hasOpenCoverRoute,fresh} from '../src/game.js';
const setup=()=>{const battle=new Battle(1,fresh(),'cover-plan',{seed:2026});return {battle,planner:new CoverPlanner(battle)}};
const playerCovers=b=>b.covers.filter(c=>c.owner==='player');

test('preview, rotation and cancellation never change terrain, ids or seed',()=>{
 const {battle:b,planner:p}=setup(),before=structuredClone(b.covers),id=b.nextCoverId,seed=b.seed;
 p.preview(250,200);assert.equal(p.validation().ok,true);p.rotate();
 assert.deepEqual(b.covers,before);assert.equal(b.nextCoverId,id);assert.equal(b.seed,seed);
 p.cancel();assert.equal(p.draft,null);assert.deepEqual(b.covers,before);assert.equal(p.history.length,0);
});
test('only explicit confirmation creates a cover; repeated confirmation is harmless',()=>{
 const {battle:b,planner:p}=setup();p.preview(250,200);assert.equal(playerCovers(b).length,0);
 assert.equal(p.confirm().ok,true);assert.equal(playerCovers(b).length,1);assert.equal(p.draft,null);
 assert.equal(p.confirm().ok,false);assert.equal(playerCovers(b).length,1);assert.equal(p.history.length,1);
});
test('invalid previews show specific reasons and commit nothing',()=>{
 const {battle:b,planner:p}=setup(),before=structuredClone(b.covers),id=b.nextCoverId;
 for(const [x,y,code] of [[100,200,'spawn'],[600,200,'region'],[250,20,'region'],[NaN,200,'invalid'],[Infinity,200,'invalid'],[b.covers[0].x,b.covers[0].y,'overlap']]){
  p.preview(x,y);assert.equal(p.validation().code,code);assert.equal(p.confirm().ok,false);assert.deepEqual(b.covers,before);assert.equal(b.nextCoverId,id);
 }
 p.cancel();p.preview(250,200);assert.equal(p.confirm().ok,true);
});
test('three-cover quota applies to new previews but allows selecting and moving existing covers',()=>{
 const {battle:b,planner:p}=setup();for(const y of [50,200,350]){p.preview(250,y);assert.equal(p.confirm().ok,true)}
 p.preview(350,200);assert.equal(p.validation().code,'limit');assert.equal(p.confirm().ok,false);p.cancel();
 assert.equal(playerCovers(b).length,COVER_PLACEMENT.limit);const c=playerCovers(b)[0];assert.ok(p.select(c.id));p.preview(350,50);assert.ok(p.confirm().ok);assert.equal(c.x,350);assert.equal(playerCovers(b).length,3);
});
test('selecting and rotating a placed cover stays a draft; cancel restores its exact state',()=>{
 const {battle:b,planner:p}=setup();p.preview(250,200);p.confirm();const c=playerCovers(b)[0],before={...c};
 assert.ok(p.select(c.id));assert.equal(p.validation().code,'unchanged');assert.equal(p.confirm().ok,false);p.rotate();p.preview(350,220);assert.equal(p.validation().ok,true);assert.deepEqual(c,before);
 p.cancel();assert.deepEqual(c,before);assert.equal(p.history.length,1);
});
test('confirmed movement and rotation can each be undone before undoing placement',()=>{
 const {battle:b,planner:p}=setup(),neutral=structuredClone(b.covers);p.preview(250,200);p.confirm();const c=playerCovers(b)[0];
 p.select(c.id);p.preview(350,220);assert.ok(p.confirm().ok);p.select(c.id);p.rotate();assert.ok(p.confirm().ok);assert.equal(c.angle,Math.PI/2);
 assert.ok(p.undo());assert.equal(c.angle,0);assert.equal(c.x,350);assert.ok(p.undo());assert.equal(c.x,250);assert.equal(c.y,200);assert.ok(p.undo());assert.deepEqual(b.covers,neutral);assert.equal(p.undo(),false);
});
test('pending drafts cannot accidentally undo committed terrain',()=>{
 const {battle:b,planner:p}=setup();p.preview(250,200);p.confirm();const before=structuredClone(b.covers);p.preview(350,200);
 assert.equal(p.canUndo,false);assert.equal(p.undo(),false);assert.deepEqual(b.covers,before);p.cancel();assert.equal(p.canUndo,true);assert.ok(p.undo());
});
test('four rotations of a selected cover are unchanged, not a duplicate history entry',()=>{
 const {battle:b,planner:p}=setup();p.preview(250,200);p.confirm();p.select(playerCovers(b)[0].id);for(let i=0;i<4;i++)p.rotate();
 assert.equal(p.validation().code,'unchanged');assert.equal(p.confirm().ok,false);assert.equal(p.history.length,1);assert.equal(playerCovers(b)[0].angle,0);
});
test('movement into another cover is rejected, including at the quota',()=>{
 const {battle:b,planner:p}=setup();for(const y of [50,200,350]){p.preview(250,y);p.confirm()}
 const [one,two]=playerCovers(b),before={...one};p.select(one.id);p.preview(two.x,two.y);assert.equal(p.validation().code,'overlap');assert.equal(p.confirm().ok,false);assert.deepEqual(one,before);
});
test('route guard rejects the last gap in a wall and accepts a path around it',()=>{
 const {battle:b,planner:p}=setup();b.covers=[50,150,350].map((y,id)=>({id,x:350,y,angle:0,hp:120,maxHp:120,owner:'neutral'}));
 assert.equal(hasOpenCoverRoute(b.covers),true);p.preview(350,250);assert.equal(p.validation().code,'route');assert.equal(p.confirm().ok,false);assert.equal(playerCovers(b).length,0);
 p.preview(500,250);assert.equal(p.validation().ok,true);assert.equal(p.confirm().ok,true);assert.equal(hasOpenCoverRoute(b.covers),true);
});
test('destroyed obstacles do not block a route',()=>{
 const wall=[50,150,250,350].map((y,id)=>({id,x:350,y,hp:120}));assert.equal(hasOpenCoverRoute(wall),false);wall[1].hp=0;assert.equal(hasOpenCoverRoute(wall),true);
});
test('battle start and end lock confirmation, selection and undo',()=>{
 for(const state of ['running','result']){const {battle:b,planner:p}=setup();p.preview(250,200);p.confirm();p.preview(350,200);const before=structuredClone(b.covers);if(state==='running')b.time=.1;else b.result='win';assert.equal(p.validation().code,'locked');assert.equal(p.confirm().ok,false);assert.equal(p.select(playerCovers(b)[0].id),false);p.cancel();assert.equal(p.undo(),false);assert.deepEqual(b.covers,before)}
});
test('stale selection cannot move neutral terrain or reuse a missing cover',()=>{
 const {battle:b,planner:p}=setup();assert.equal(p.select(b.covers[0].id),false);p.preview(250,200);p.confirm();const c=playerCovers(b)[0];p.select(c.id);b.removeCover(c.id);p.preview(350,200);assert.equal(p.validation().code,'missing');assert.equal(p.confirm().ok,false);assert.equal(playerCovers(b).length,0);
});
test('seeded campaigns retain routes and deterministic neutral terrain after cancelled previews',()=>{
 for(let level=1;level<=10;level++)for(const seed of [0,1,42,4294967295]){
  const b=new Battle(level,fresh(),'seed-a',{seed}),original=new Battle(level,fresh(),'seed-b',{seed}),p=new CoverPlanner(b);assert.equal(hasOpenCoverRoute(b.covers),true);p.preview(250,200);p.rotate();p.cancel();assert.deepEqual(b.covers,original.covers);assert.equal(b.seed,seed);
 }
});
