import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle} from '../src/field-battle.js';
import {CANNON_RADIUS,chapter6Attack,chapter6BannerNearby,chapter6Tick} from '../src/chapter6-battle.js';
import {advanceObjectives} from '../src/field-objectives.js';
import {fieldGeometry,fieldSegmentAllowed,inFieldSand,moveFieldUnit,WIDE_FIELD} from '../src/field-geometry.js';
import {encounterSite} from '../src/field-siege.js';
import {fresh,UNITS} from '../src/game.js';
import {normalizeProfile} from '../src/profile.js';
import {treeStagger} from '../src/tree-battle.js';

function profile(...learned){
 const p=normalizeProfile(fresh());
 p.tree.learned.push(...learned);
 return p;
}
const rows=(...types)=>types.map(type=>({type,count:1,level:1}));
function setUnit(unit,x,y){
 Object.assign(unit,{x,y,clock:999,walking:false});
 return unit;
}
function make(player,enemy,options={}){
 return new FieldBattle({profile:profile(),seed:923,player:rows(...player),enemy:rows(...enemy),...options});
}
const unit=(b,side,type)=>b.units.find(u=>u.type===type&&u.side===side);

test('chapter six appends four stable roster IDs and distinguishes the rifle and cannon by reach',()=>{
 assert.deepEqual(UNITS.slice(30,38).map(u=>u.name),
  ['手铳兵','投弹兵','金丹护卫','焰符师','线膛兵','轻炮组','引雷兵','旗阵卫']);
 const b=make([24,34,35,36,37],[]);
 assert.ok(unit(b,0,35).range>unit(b,0,34).range);
 assert.ok(unit(b,0,34).range>unit(b,0,24).range);
});

test('rifle punishes stationary targets and damages shield durability on both sides',()=>{
 for(const side of [0,1]){
  const b=make(side?[2,0]:[34],side?[34]:[2,0]),rifle=unit(b,side,34);
  const target=unit(b,1-side,0),shield=unit(b,1-side,2);
  target.walking=true;
  b.hit(rifle,target);
  const movingLoss=target.maxHp-target.hp;
  target.hp=target.maxHp;
  target.walking=false;
  b.hit(rifle,target);
  assert.ok(Math.abs(target.maxHp-target.hp-movingLoss*1.15)<1e-6);
  b.hit(rifle,shield);
  assert.ok(shield.guardMax-shield.guard>18);
 }
});

test('light cannon needs continuous arming, traverses a high wall in flight and then lands',()=>{
 const b=make([35],[0],{...WIDE_FIELD,site:'north-citadel',terrain:'plain'});
 const gun=setUnit(unit(b,0,35),b.width*.486,b.height*.45);
 const target=setUnit(unit(b,1,0),b.width*.550,b.height*.45);
 assert.equal(fieldSegmentAllowed(b,gun,target),false);
 b.start();
 b.updateTargets();
 gun.clock=0;
 for(let i=0;i<10;i++)b.actUnit(gun,.05);
 assert.equal(b.chapter6Shells,undefined);
 moveFieldUnit(b,gun,{x:gun.x+20,y:gun.y},.1,100);
 assert.equal(gun.gunSetup,0);
 for(let i=0;i<12;i++)b.actUnit(gun,.05);
 gun.stagger=.1;
 b.actUnit(gun,.05);
 assert.equal(gun.gunSetup,0);
 b.actUnit(gun,.05);
 for(let i=0;i<22;i++)b.actUnit(gun,.05);
 assert.equal(b.chapter6Shells,undefined);
 b.actUnit(gun,.05);
 assert.equal(b.chapter6Shells.length,1);
 b.time=.51;chapter6Tick(b);
 assert.equal(target.hp,target.maxHp);
 b.time=.52;chapter6Tick(b);
 assert.ok(target.hp<target.maxHp);
 assert.ok(target.x>b.width*.550);
 assert.ok(b.highlights.some(h=>h.kind==='blast'&&h.radius===CANNON_RADIUS));
 assert.equal(b.chapter6Shells.length,0);
});

test('artillery engineering only accelerates friendly arming and pending fire is dropped on retreat',()=>{
 const b=make([35],[35],{profile:profile('T34')});
 const [friendly,enemy]=[0,1].map(side=>setUnit(unit(b,side,35),700+side*180,420));
 b.start();
 b.updateTargets();
 friendly.clock=enemy.clock=0;
 for(let i=0;i<18;i++)for(const u of [friendly,enemy])b.actUnit(u,.05);
 assert.deepEqual(b.chapter6Shells.map(shell=>shell.source.side),[0]);
 for(let i=0;i<6;i++)b.actUnit(enemy,.05);
 assert.deepEqual(b.chapter6Shells.map(shell=>shell.source.side),[0,1]);
 assert.ok(b.retreat());
 assert.equal(b.chapter6Shells.length,0);
});

test('lightning chains to two nearest distinct same-side enemies within 85 of the primary',()=>{
 const b=make([36],[0,1,2,4,5]);
 const caster=setUnit(unit(b,0,36),600,450),primary=setUnit(unit(b,1,2),760,450);
 const nearest=setUnit(unit(b,1,1),785,450),second=setUnit(unit(b,1,0),760,490);
 const third=setUnit(unit(b,1,4),760,508),outside=setUnit(unit(b,1,5),847,450);
 b.start();b.updateTargets();caster.targetId=primary.id;caster.clock=0;
 b.actUnit(caster,1/60);
 for(const target of [primary,nearest,second]){
  assert.ok(target.hp<target.maxHp);
  assert.equal(target.shockedUntil,2);
 }
 for(const target of [third,outside]){
  assert.equal(target.hp,target.maxHp);
  assert.equal(target.shockedUntil,undefined);
 }
 assert.equal(b.highlights.filter(h=>h.kind==='lightning').length,3);
});

test('cannon and lightning combo adds fortification damage and shield penetration only for player research',()=>{
 function fire(side,combo,shocked,workshop=false){
  const b=make(side?[2]:[35],side?[35]:[2],{profile:profile(...(combo?['T34','X33']:[]))});
  if(workshop)b.fieldGrowth.cannonWorkshop=true;
  const gun=setUnit(unit(b,side,35),700+side*200,450);
  const victim=setUnit(unit(b,1-side,2),700+(1-side)*200,450);
  victim.shockedUntil=shocked?2:0;
  b.covers.push({id:12,x:victim.x,y:victim.y+20,maxHp:336,hp:336,owner:1-side,material:'stone',preset:true});
  b.start();b.updateTargets();
  chapter6Attack(b,gun,victim);
  b.time=.52;chapter6Tick(b);
  return {fort:336-b.covers[0].hp,hp:victim.maxHp-victim.hp,guard:victim.guardMax-victim.guard};
 }
 const normal=fire(0,false,true),breach=fire(0,true,true);
 assert.ok(Math.abs(breach.fort/normal.fort-1.4)<1e-9);
 assert.ok(breach.guard>normal.guard&&breach.hp>normal.hp);
 assert.deepEqual(fire(0,true,false),normal);
 assert.deepEqual(fire(1,true,true),fire(1,false,true));
 assert.ok(Math.abs(fire(0,true,true,true).fort/breach.fort-1.15)<1e-9);
 assert.deepEqual(fire(1,true,true,true),fire(1,true,true));
});

test('living same-side flags reduce stagger without stacking and improve capture without inventing soldiers',()=>{
 const b=make([0,37,37],[1,37]);
 const point=b.objectives[0];
 const ally=setUnit(unit(b,0,0),point.x,point.y);
 const flags=b.units.filter(u=>u.side===0&&u.type===37);
 setUnit(flags[0],point.x-110,point.y);
 setUnit(flags[1],point.x-160,point.y);
 const opponent=setUnit(unit(b,1,1),point.x+70,point.y);
 const enemyFlag=setUnit(unit(b,1,37),point.x+180,point.y);
 b.start();b.updateTargets();
 assert.equal(chapter6BannerNearby(b,ally),true);
 assert.equal(treeStagger(b,ally,1),.75);
 assert.equal(treeStagger(b,opponent,1),.75);
 // Add the second player's flag to the first's range; effect is still capped at 25%.
 setUnit(flags[1],point.x-109,point.y);
 b.updateTargets();
 assert.equal(treeStagger(b,ally,1),.75);
 flags[1].hp=0;
 setUnit(enemyFlag,point.x+100,point.y);
 b.updateTargets();
 advanceObjectives(b,1);
 assert.equal(point.owner,null);
 assert.equal(point.heldSeconds,0);
 // The opponent still has one body in range, so the player wins by real numerical advantage.
 setUnit(enemyFlag,point.x+180,point.y);
 b.updateTargets();
 for(let i=0;i<25;i++)advanceObjectives(b,.1);
 assert.equal(point.owner,0);
 flags[0].hp=0;
 assert.equal(treeStagger(b,ally,1),1);
});

test('banner volley acceleration is exclusive to researched rifles within the aura',()=>{
 for(const [withResearch,expected] of [[true,1-.3/.9],[false,.7]]){
  const b=make([34,37],[34,37],{profile:profile(...(withResearch?['T32','X36']:[]))});
  for(const side of [0,1]){
   const row=setUnit(unit(b,side,34),side?1100:460,450);
   setUnit(unit(b,side,37),row.x,row.y+100);
   row.clock=1;
  }
  b.start();b.updateTargets();
  b.actUnit(unit(b,0,34),.3);b.actUnit(unit(b,1,34),.3);
  assert.ok(Math.abs(unit(b,0,34).clock-expected)<1e-6);
  assert.equal(unit(b,1,34).clock,.7);
 }
});

test('red desert sand slows walking and a charge equally for the two sides',()=>{
 const b=make([],[],{...WIDE_FIELD,site:'desert-approach'});
 const g=fieldGeometry(b);
 for(const side of [0,1]){
  const walker={side,x:g.width*.47,y:g.height*.326,tactic:'advance'};
  const charge={...walker,tactic:'charge'};
  const firm={...walker,y:g.height*.5};
  assert.equal(inFieldSand(b,walker),true);
  assert.equal(inFieldSand(b,firm),false);
  for(const [u,expected] of [[walker,75],[charge,55],[firm,100]]){
   const d=moveFieldUnit(b,u,{x:u.x+(side?-100:100),y:u.y},1,100);
   assert.ok(Math.abs(d-expected)<1e-6);
  }
 }
 assert.equal(encounterSite({region:'desert',targetId:'desert-citadel'}),'desert-citadel');
 assert.equal(encounterSite({region:'desert',targetId:'desert-convoy'}),'desert-approach');
});

test('chapter six mixed combat is deterministic under three display speeds',()=>{
 const settings={...WIDE_FIELD,site:'desert-citadel',terrain:'plain',profile:profile('T34','X33','T32','X36')};
 const battles=[1,2,3].map(rate=>{
  const b=make([34,35,36,37,2],[34,35,36,37,2],settings);
  for(const [i,u] of b.units.entries())setUnit(u,b.width*(u.side?.52:.48),b.height*.43+i*9).clock=.1;
  b.start();
  for(let i=0;i<240/rate;i++)b.advance(1/60,rate);
  return {seed:b.seed,summary:b.summary({tactics:true}),hp:b.units.map(u=>u.hp),damage:b.damageNumbers};
 });
 assert.deepEqual(battles[1],battles[0]);
 assert.deepEqual(battles[2],battles[0]);
});

test('banner drill ground accelerates friendly capture by ten additional percentage points',()=>{
 const p=profile();
 p.tree.buildings.B24=23;
 const b=make([0,37],[1],{profile:p});
 const point=b.objectives[0];
 setUnit(unit(b,0,0),point.x,point.y);
 setUnit(unit(b,0,37),point.x-80,point.y);
 setUnit(unit(b,1,1),point.x+200,point.y);
 b.start();b.updateTargets();
 advanceObjectives(b,2.35);
 assert.equal(point.owner,0);
});
