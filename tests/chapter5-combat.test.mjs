import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle,fieldAbility} from '../src/field-battle.js';
import {UNITS,ATTACK_MOTIONS,Battle,fresh} from '../src/game.js';
import {chapter5Attack,chapter5Tick,chapter5Index,CHAPTER5_QUEUE_CAP} from '../src/chapter5-battle.js';
import {treeStagger} from '../src/tree-battle.js';
import {attackVisual,drawAttack} from '../src/field-attack-visuals.js';
const profile=learned=>({tree:{learned,recruited:[],buildings:{}}});
function fixture(type=33,{learned=[],count=5,friend=0}={}){
 const b=new FieldBattle({profile:profile(learned),player:[{type,count:1},...(friend?[{type:0,count:friend}]:[])],enemy:[{type:0,count}],seed:7319});
 b.start();const source=b.units.find(u=>u.type===type&&!u.side),enemies=b.units.filter(u=>u.side);
 Object.assign(source,{x:500,y:450,clock:2.2});
 enemies.forEach((u,i)=>Object.assign(u,{x:620+i*2,y:450,clock:100,atk:0,speed:0}));
 return {b,source,enemies};
}
function tick(b,time){b.time=time;chapter5Tick(b)}
test('stable types 30–33, costs, motions and field descriptions',()=>{
 assert.equal(UNITS.length,38);assert.deepEqual(UNITS.slice(30,34).map(u=>u.treeId),['U17','U18','U19','U20']);
 assert.deepEqual(UNITS.slice(30,34).map(u=>u.cost),[78,86,84,88]);
 for(let type=30;type<=33;type++){assert.ok(ATTACK_MOTIONS[type].kind);assert.ok(fieldAbility(type).length>15);const e=attackVisual({type,ranged:type!==32,x:0,y:0},{x:80,y:50});const c=new Proxy({},{get:()=>()=>{},set:()=>true});for(const life of [e.duration,.1])drawAttack(c,{...e,life},{ox:0,oy:0,scaleX:1,scaleY:1})}
});
test('T28 adds ten actual world units and X26 reduces only named player troop stun',()=>{
 const a=fixture(30),b=fixture(30,{learned:['T28','X26']});assert.equal(a.source.range,175);assert.equal(b.source.range,185);
 for(const type of [21,28,32,33])assert.equal(treeStagger(b.b,{type,side:0},1),.85);
 for(const type of [0,16,25,29,30,31])assert.equal(treeStagger(b.b,{type,side:0},1),1);
 assert.equal(treeStagger(b.b,{type:33,side:1},1),1);
});
test('handgun damage waits for its visible flight, never pierces guard',()=>{
 const {b,source,enemies:[t]}=fixture(30);t.guard=70;const hp=t.hp;chapter5Attack(b,source,t);tick(b,.09);assert.equal(t.hp,hp);tick(b,.1);assert.ok(t.hp<hp);assert.ok(t.guard<70);const after=t.hp;tick(b,.3);assert.equal(t.hp,after);
});
test('bomb has one primary + at most two 35% secondary hits, ignores only low cover',()=>{
 const {b,source,enemies}=fixture(31);b.covers=[{x:570,y:450,hp:260,owner:1}];const hp=enemies.map(u=>u.hp);chapter5Attack(b,source,enemies[0]);tick(b,.35);assert.deepEqual(enemies.map(u=>u.hp),hp);tick(b,.36);
 assert.equal(hp[0]-enemies[0].hp,30);assert.ok(Math.abs(hp[1]-enemies[1].hp-10.5)<1e-8);assert.equal(enemies.filter((u,i)=>u.hp<hp[i]).length,3);assert.equal(b.covers[0].hp,260);assert.equal(b.damageNumbers.length,3);
});
test('flame is avoidable, resolves once, caps targets and reduces next cooldown once',()=>{
 const {b,source,enemies}=fixture(33,{learned:['X30']});const hp=enemies.map(u=>u.hp);chapter5Attack(b,source,enemies[0]);tick(b,.64);assert.deepEqual(enemies.map(u=>u.hp),hp);tick(b,.65);assert.equal(enemies.filter((u,i)=>u.hp<hp[i]).length,3);assert.ok(Math.abs(source.clock-2.05)<1e-8);assert.equal(b.chapter5Burns.size,3);
 const miss=fixture(33,{learned:['X30']});chapter5Attack(miss.b,miss.source,miss.enemies[0]);miss.enemies.forEach(u=>u.x+=200);tick(miss.b,.65);assert.equal(miss.source.clock,2.2);assert.equal(miss.b.chapter5Burns?.size||0,0);
});
test('X30 next cooldown never falls below .25 and burns never trigger it',()=>{
 const {b,source,enemies:[t]}=fixture(33,{learned:['X30']});source.clock=.3;chapter5Attack(b,source,t);tick(b,.65);assert.equal(source.clock,.25);tick(b,1.65);assert.equal(source.clock,.25);
});
test('burn applies two 8% ticks with one layer across equal and weaker sources',()=>{
 const {b,source,enemies:[t]}=fixture(33,{count:1});chapter5Attack(b,source,t);tick(b,.65);const hp=t.hp;tick(b,1.64);assert.equal(t.hp,hp);tick(b,1.65);assert.ok(Math.abs(hp-t.hp-2.08)<1e-8);tick(b,2.65);assert.ok(Math.abs(hp-t.hp-4.16)<1e-8);assert.equal(b.chapter5Burns.size,0);
 const f=fixture(33,{count:1});const weak={...f.source,id:900,atk:10};f.b.units.push(weak);chapter5Attack(f.b,f.source,f.enemies[0]);chapter5Attack(f.b,weak,f.enemies[0]);tick(f.b,.65);assert.equal(f.b.chapter5Burns.size,1);assert.equal(f.b.chapter5Burns.get(f.enemies[0].id).attack.atk,26);const pre=f.enemies[0].hp;tick(f.b,1.65);assert.ok(Math.abs(pre-f.enemies[0].hp-2.08)<1e-8);
});
test('guard protects self + at most three, consumes once, never refreshes through another guard',()=>{
 const {b,source,enemies:[enemy]}=fixture(32,{friend:6,learned:['X28']});for(const u of b.units.filter(u=>!u.side))Object.assign(u,{x:500,y:450});tick(b,0);assert.equal(b.units.filter(u=>u.chapter5GuardReceived).length,4);assert.equal(source.guardMax,70);assert.equal(source.chapter5GuardUntil,10);
 const ally=b.units.find(u=>u!==source&&u.chapter5GuardReceived);const hp=ally.hp;enemy.atk=40;b.hit(enemy,ally);assert.equal(hp-ally.hp,32);b.hit(enemy,ally);assert.equal(hp-ally.hp,72);
 const extra={...source,id:999,chapter5GuardCast:false,chapter5GuardReceived:false};b.units.push(extra);tick(b,1);assert.equal(ally.chapter5GuardUntil,10);assert.equal(ally.chapter5GuardSpent,true);assert.equal(extra.chapter5GuardCast,true);
 tick(b,11);assert.equal(source.chapter5GuardUntil,10);assert.equal(source.chapter5GuardCast,true);
});
test('guard threshold and eight-second expiry do not reduce small or late hits',()=>{
 const {b,source,enemies:[enemy]}=fixture(32,{friend:1});const ally=b.units.find(u=>!u.side&&u.type===0);Object.assign(ally,{x:500,y:450});tick(b,0);assert.equal(ally.chapter5GuardUntil,8);enemy.atk=10;const hp=ally.hp;b.hit(enemy,ally);assert.equal(hp-ally.hp,10);assert.equal(ally.chapter5GuardSpent,false);tick(b,8);enemy.atk=40;b.hit(enemy,ally);assert.equal(hp-ally.hp,50);
});
test('pause, death, reserves, retreat and result cannot leak delayed hits or resurrection',()=>{
 const f=fixture();chapter5Attack(f.b,f.source,f.enemies[0]);const hp=f.enemies[0].hp;f.b.phase='paused';f.b.step(.1);assert.equal(f.b.time,0);assert.equal(f.enemies[0].hp,hp);f.b.phase='battle';f.source.hp=0;tick(f.b,1);assert.equal(f.enemies[0].hp,hp);assert.equal(f.b.chapter5Pending.length,0);
 const r=fixture();chapter5Attack(r.b,r.source,r.enemies[0]);r.b.retreat();assert.equal(r.b.chapter5Pending.length,0);r.b.step(.1);assert.equal(r.b.time,0);
 const w=fixture();chapter5Attack(w.b,w.source,w.enemies[0]);w.enemies.forEach(u=>u.hp=0);w.b.checkResult();assert.equal(w.b.result,'win');assert.equal(w.b.chapter5Pending.length,0);
 const b=new FieldBattle({player:[{type:32,count:2}],enemy:[{type:31,count:2}],playerCap:1,enemyCap:1});b.start();b.units[0].hp=0;b.step(.1);assert.equal(b.summary().active[0],1);assert.equal(b.dead[0],1);assert.equal(b.units.find(u=>!u.side).chapter5GuardCast,undefined);
});
test('friendly fire is rejected even by direct delayed hit entry',()=>{const {b,source}=fixture(31);const hp=source.hp;b.hit(source,source);assert.equal(source.hp,hp)});
test('three terrain fixtures with chapter five converge deterministically and conserve armies',()=>{
 for(const terrain of ['plain','bridge','forest'])for(const seed of [7319,7320,7321]){const b=new FieldBattle({player:[30,31,32,33].map(type=>({type,count:6,level:4})),enemy:[23,24,26,28].map(type=>({type,count:6,level:4})),terrain,seed});b.start();for(let i=0;i<2400&&!b.result;i++)b.step(.1);assert.ok(b.result);const s=b.summary();for(let side=0;side<2;side++)assert.equal(s.active[side]+s.reserve[side]+s.dead[side],24);assert.ok(b.effects.length<=75);assert.equal(b.chapter5Pending.length,0)}
});
test('1000 active troops have bounded queue, burns and effects without borrowing caps',()=>{
 const b=new FieldBattle({player:[{type:33,count:1000}],enemy:[{type:31,count:1000}],playerCap:500,enemyCap:500});b.start();b.units.forEach(u=>Object.assign(u,{x:u.side?610:500,y:450,clock:0}));b.updateTargets();for(let i=0;i<80;i++){b.step(1/60);assert.ok((b.chapter5Pending?.length||0)<=CHAPTER5_QUEUE_CAP);assert.ok((b.chapter5Burns?.size||0)<=1000);assert.ok(b.effects.length<=75)}const s=b.summary();assert.ok(s.active.every(n=>n<=500));for(let side=0;side<2;side++)assert.equal(s.active[side]+s.reserve[side]+s.dead[side],1000);
});
test('historical ten-level Battle accepts new definitions without crashing, abilities remain FieldBattle-only',()=>{
 for(let level=1;level<=10;level++){const b=new Battle(level,fresh(),'chapter5-compat',{seed:7319});assert.equal(b.initial(0),true);for(let type=30;type<=33;type++)assert.equal(b.spawn(type,1,200,true),true);for(const u of b.units)u.x=u.side?650:600;for(let i=0;i<90&&!b.result;i++)b.step(.05);assert.ok(b.units.every(u=>Number.isFinite(u.hp)));}
});
test('X26 applies to real axe and brace inflicted stagger, not enemy cultivation troops',()=>{
 const {b,source,enemies:[axe]}=fixture(33,{learned:['X26'],count:1});axe.type=14;axe.atk=1;b.hit(axe,source);b.hit(axe,source);assert.ok(Math.abs(source.stagger-.35*.85)<1e-9);
 source.type=21;source.tactic='charge';source.x=600;axe.type=26;axe.x=620;axe.walking=false;axe.guard=0;b.hit(source,axe);assert.ok(Math.abs(source.stagger-.55*.85)<1e-9);
});
test('strongest burn replaces weaker without stacking or duplicating tick cadence',()=>{
 const f=fixture(33,{count:1});const strong={...f.source,id:990,atk:40};f.b.units.push(strong);chapter5Attack(f.b,f.source,f.enemies[0]);chapter5Attack(f.b,strong,f.enemies[0]);tick(f.b,.65);const burn=f.b.chapter5Burns.get(f.enemies[0].id);assert.equal(burn.attack.atk,40);assert.equal(f.b.chapter5Burns.size,1);const hp=f.enemies[0].hp;tick(f.b,1.65);assert.ok(Math.abs(hp-f.enemies[0].hp-3.2)<1e-8);
});
test('chapter five delayed attacks remain deterministic across display frame rates',()=>{
 const run=dt=>{const b=new FieldBattle({player:[30,31,32,33].map(type=>({type,count:8})),enemy:[30,31,32,33].map(type=>({type,count:8})),seed:7320});b.start();for(let i=0;i<20000&&!b.result;i++)b.advance(dt);assert.ok(b.result);return b.summary()};assert.deepEqual(run(1/30),run(1/60));
});
test('flame telegraph stays on landing point, countdown shrinks, impact draws bounded flame pulse',()=>{
 const effect=attackVisual({type:33,ranged:true,side:0,x:100,y:200},{x:300,y:400}),saved=structuredClone(effect),p={ox:10,oy:20,scaleX:.5,scaleY:.25};
 const render=age=>{const calls=[];const c=new Proxy({},{get:(_,key)=>(...args)=>calls.push([key,...args]),set:(_,key,value)=>{calls.push(['set',key,value]);return true}});drawAttack(c,{...effect,life:effect.duration-age},p);return calls};
 const early=render(.01),late=render(.60),impact=render(.70),tail=render(.90),rings=c=>c.filter(v=>v[0]==='ellipse');
 for(const calls of [early,late]){const r=rings(calls);assert.equal(r.length,3);assert.ok(r.every(v=>v[1]===160&&v[2]===120));assert.equal(r[0][3],22.5);assert.equal(r[0][4],11.25);assert.equal(calls.filter(v=>v[0]==='quadraticCurveTo').length,0)}
 assert.ok(rings(late)[2][3]<rings(early)[2][3]);
 for(const calls of [impact,tail]){assert.equal(rings(calls).length,2);assert.equal(calls.filter(v=>v[0]==='quadraticCurveTo').length,25);assert.ok(calls.some(v=>v[0]==='set'&&v[1]==='fillStyle'&&v[2]==='#e56b2b'));assert.equal(calls.filter(v=>v[0]==='save').length,calls.filter(v=>v[0]==='restore').length)}
 assert.equal(effect.flight,.65);assert.equal(effect.duration,.95);assert.deepEqual(effect,saved);
 const old=attackVisual({type:25,ranged:true,side:0,x:0,y:0},{x:1,y:1});assert.equal(old.duration,.4);
});
test('old-only armies never allocate chapter five grid, queue or burn map',()=>{
 const b=new FieldBattle({player:[{type:0,count:10}],enemy:[{type:28,count:10}]});b.start();for(let i=0;i<20;i++)b.step(1/60);assert.equal(b.chapter5Enabled,false);assert.equal(b.chapter5Bins,undefined);assert.equal(b.chapter5Pending,undefined);assert.equal(b.chapter5Burns,undefined);
});
