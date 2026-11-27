import assert from 'node:assert/strict';
import test from 'node:test';
import {FieldBattle} from '../src/field-battle.js';
import {battlefieldSiteLayout,enforceFieldBounds,fieldGeometry,moveFieldUnit,riverEdge,WIDE_FIELD} from '../src/field-geometry.js';
import {CAPTURE_RADIUS,CONTROL_RADIUS,fieldAttackRange} from '../src/field-objectives.js';

const make=(terrain='plain',player=1,enemy=0,site=null)=>new FieldBattle({
 ...WIDE_FIELD,terrain,site,player:[{type:player,count:1}],enemy:[{type:enemy,count:1}],seed:1,
});
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`expected ${a} ≈ ${b}`);
const steps=(b,n)=>{for(let i=0;i<n;i++)b.step(1/60)};
function station(unit,point,dx=0,dy=0){
 Object.assign(unit,{x:point.x+dx,y:point.y+dy,clock:60,speed:0});
}
test('all terrain flags are walkable and default hold orders can capture their named point',()=>{
 for(const [terrain,site] of [['plain'],['bridge'],['forest'],['forest','east-camp']]){
  const b=make(terrain,1,0,site),posts=battlefieldSiteLayout(b).holdPoints;
  assert.equal(b.objectives.length,2);
  for(const [i,flag] of b.objectives.entries()){
   const legal=enforceFieldBounds(b,{x:flag.x,y:flag.y});
   near(legal.x,flag.x);near(legal.y,flag.y);
   assert.ok(Math.hypot(flag.x-posts[i].x,flag.y-posts[i].y)<=CAPTURE_RADIUS-32);
  }
  if(terrain==='forest'&&!site)assert.ok(b.objectives[0].y<fieldGeometry(b).forestY);
 }
});
test('capture needs three uninterrupted seconds of a living majority, keeps ownership through ties and can reverse',()=>{
 const b=make(),[a,e]=b.units,flag=b.objectives[0];
 station(a,flag);station(e,flag,CAPTURE_RADIUS+1);
 b.start();steps(b,179);
 assert.equal(flag.owner,null);assert.equal(flag.challenger,0);
 station(e,flag);steps(b,1);
 assert.equal(flag.heldSeconds,0);assert.equal(flag.challenger,null);
 station(e,flag,CAPTURE_RADIUS+1);steps(b,180);
 assert.equal(flag.owner,0);assert.equal(b.objectives[1].owner,null);
 station(e,flag);steps(b,10);assert.equal(flag.owner,0);
 station(a,flag,0,CAPTURE_RADIUS+1);steps(b,179);
 assert.equal(flag.owner,0);assert.equal(flag.challenger,1);
 steps(b,1);assert.equal(flag.owner,1);
});
test('a controlled flag affects real attacks and defense only within its range, symmetrically and without stacking',()=>{
 for(const side of [0,1]){
  const b=make('plain',1,1),u=b.units[side],opponent=b.units[1-side],flag=b.objectives[0];
  b.start();station(u,flag,0,CONTROL_RADIUS);station(opponent,u,u.range*1.08);
  for(const point of b.objectives){point.x=flag.x;point.y=flag.y;point.owner=side}
  near(fieldAttackRange(b,u),u.range*1.12);
  assert.equal(fieldAttackRange(b,opponent),opponent.range);
  u.clock=0;b.step(1/60);assert.ok(opponent.hp<opponent.maxHp);
  let before=u.hp;b.hit(opponent,u);near(before-u.hp,opponent.atk*.9);
  u.walking=true;before=u.hp;b.hit(opponent,u);near(before-u.hp,opponent.atk);
  u.walking=false;u.y+=1;
  near(fieldAttackRange(b,u),u.range);before=u.hp;b.hit(opponent,u);near(before-u.hp,opponent.atk);
 }
});
test('woodland consumes a charge on the first hit with no burst highlight; all movement obeys forest speed',()=>{
 for(const side of [0,1]){
  const b=make('forest',0,0),a=b.units[side],t=b.units[1-side];
  station(a,{x:600,y:b.height/3+1});station(t,{x:602,y:b.height/3-1});
  Object.assign(a,{chargeBurst:true,tactic:'charge'});
  const before=t.hp;b.hit(a,t);
  near(before-t.hp,a.atk);assert.equal(a.chargeBurst,false);
  assert.ok(!b.highlights.some(h=>h.kind==='chargeStrike'));
  near(moveFieldUnit(b,t,{x:t.x+50,y:t.y},.1,100),7.5);
 }
 const b=make('forest',1,0),[archer,target]=b.units;
 station(target,{x:300,y:b.height/3-1});
 const before=target.hp;b.hit(archer,target);near(before-target.hp,archer.atk*.65);
});
test('main bridge and ford protect planted shields and spears from the front on both banks; area hits bypass the stance',()=>{
 for(const side of [0,1])for(const defender of [2,10,18,23,26]){
  const b=make('bridge',side?0:defender,side?defender:0),t=b.units[side],a=b.units[1-side];
  assert.equal(t.ranged,false);
  const bridge=fieldGeometry(b).bridge;
  for(const crossing of bridge.crossings){
   const y=(crossing.top+crossing.bottom)/2,bank=side?1:-1;
   for(const [dx,dy,walk,factor,aoe] of [[-bank*20,0,false,.9,false],[bank*20,0,false,1,false],[0,20,false,1,false],[-bank*20,0,true,1,false],[-bank*20,0,false,1,true]]){
    Object.assign(t,{x:riverEdge(bridge,bank,y),y,hp:t.maxHp,walking:walk});
    station(a,t,dx,dy);
    b.hit(a,t,1,{blast:aoe});
    near(t.maxHp-t.hp,a.atk*factor);
   }
  }
 }
});

test('capture art tracks the true projected radius, challenger progress and owner range without changing combat',async()=>{
 const {drawFieldObjectives}=await import('../src/field-objective-art.js');
 const calls=[],context=new Proxy({},{get:(_,key)=>(...args)=>{if(key==='ellipse')calls.push(args)}});
 const b=make('bridge'),point=b.objectives[0],p={scaleX:.32,scaleY:.24,ox:-215,oy:-95};
 Object.assign(point,{owner:1,challenger:0,heldSeconds:1.5});
 const before=structuredClone(point);
 drawFieldObjectives(context,[point],p);
 assert.deepEqual(point,before);
 const [control,capture,progress]=calls;
 near(capture[0],point.x*p.scaleX+p.ox);near(capture[1],point.y*p.scaleY+p.oy);
 near(control[2],CONTROL_RADIUS*p.scaleX);near(capture[3],CAPTURE_RADIUS*p.scaleY);
 near(progress[6]-progress[5],Math.PI);
});
