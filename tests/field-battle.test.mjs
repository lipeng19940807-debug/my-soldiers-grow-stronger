import test from 'node:test';import assert from 'node:assert/strict';import {FieldBattle} from '../src/field-battle.js';
const roster=(count)=>[{type:0,count:Math.ceil(count*.5),level:1},{type:1,count:Math.floor(count*.3),level:1},{type:2,count:count-Math.ceil(count*.5)-Math.floor(count*.3),level:1}];
test('participation excludes reserves until reinforcement and excludes the enemy',()=>{
 const b=new FieldBattle({player:[{type:0,count:1},{type:1,count:1}],enemy:[{type:2,count:2}],initialCap:1});
 assert.equal(b.participatingTypes.size,0);
 const first=b.units.find(unit=>!unit.side);
 b.start();
 assert.deepEqual([...b.participatingTypes],[first.type]);
 first.hp=0;
 b.step(1/60);
 assert.deepEqual([...b.participatingTypes].sort(),[0,1]);
});
test('finite reserves keep 500 on field and conserve 1000 troops',()=>{const b=new FieldBattle({player:roster(1000),enemy:roster(1000),initialCap:500});let s=b.summary();assert.deepEqual(s.active,[500,500]);assert.deepEqual(s.reserve,[500,500]);b.start();for(const u of b.units.filter(u=>u.side===0).slice(0,35))u.hp=0;b.step(.1);s=b.summary();assert.equal(s.active[0]+s.reserve[0]+s.dead[0],1000);assert.ok(s.active[0]<=500);assert.equal(s.dead[0],35)});
test('finite zero troops terminate without spawning or resurrecting',()=>{const b=new FieldBattle({player:roster(5),enemy:roster(5),initialCap:5});b.start();b.units.filter(u=>u.side).forEach(u=>u.hp=0);b.step(.1);assert.equal(b.result,'win');b.step(1);assert.equal(b.units.filter(u=>u.side).length,0)});
test('skills cool down and cannot trigger before battle',()=>{const b=new FieldBattle({player:roster(20),enemy:roster(20)});assert.equal(b.useSkill('heal'),false);b.start();assert.equal(b.useSkill('heal'),true);assert.equal(b.useSkill('heal'),false);assert.equal(b.useSkill('bad'),false)});
test('battle speed scales fixed ticks and skill cooldowns without clipping 3× frames',()=>{
 const run=(rate,frames)=>{const b=new FieldBattle({player:roster(20),enemy:roster(20),seed:7319});b.start();b.useSkill('rally');for(let i=0;i<frames;i++)b.advance(.05,rate);return b};
 for(const rate of [1,1.5,2,3]){
  const battle=run(rate,20),normal=run(1,20*rate);
  assert.ok(Math.abs(battle.time-rate)<1e-9);
  assert.ok(Math.abs(battle.cooldowns.rally-(22-rate))<1e-9);
  assert.deepEqual(battle.summary(),normal.summary());
  assert.deepEqual(battle.units,normal.units);
 }
});
test('cover placement phase and bounds are enforced',()=>{const b=new FieldBattle();assert.equal(b.deployCover(100,100),false);assert.equal(b.deployCover(300,180),true);assert.equal(b.deployCover(300,190),false);assert.equal(b.deployCover(300,400),true);assert.equal(b.deployCover(300,620),true);assert.equal(b.deployCover(500,800),false);b.start();assert.equal(b.deployCover(500,800),false)});
test('seeded battles reproducible and army skill actually improves stats',()=>{const args={player:[{type:0,count:10,level:1,skill:2}],enemy:roster(10),seed:31};const a=new FieldBattle(args),b=new FieldBattle(args);assert.deepEqual(a.units,b.units);assert.ok(Math.abs(a.units.find(u=>!u.side).atk-27.5)<1e-9)});
test('bridge combat makes progress, finite results, no river escape',()=>{const b=new FieldBattle({player:roster(30),enemy:roster(25),terrain:'bridge'});b.start();for(let i=0;i<1800&&!b.result;i++)b.step(.1);assert.ok(b.dead[0]+b.dead[1]>0);assert.ok(b.units.every(u=>u.x<=770||u.x>=830||u.y>=355&&u.y<=545))});
test('retreat returns survivors and ignores invalid dt',()=>{const b=new FieldBattle({player:roster(25),enemy:roster(25),initialCap:10});b.start();b.step(NaN);assert.equal(b.time,0);b.retreat();assert.equal(b.summary().survivors.reduce((s,a)=>s+a.count,0),25);const t=b.time;b.step(1);assert.equal(b.time,t)});
test('old upgrades, rank and civilization numerical investments remain active',()=>{const p={upgrades:[2,0,0],xp:240,progression:{learned:['P02','P15']}};const b=new FieldBattle({player:[{type:0,count:1}],profile:p});const u=b.units[0];assert.ok(Math.abs(u.atk-25*1.04*1.33)<1e-9);assert.ok(Math.abs(u.maxHp-145*1.04*1.33)<1e-9)});
test('healers prioritize a nearby injured friend, not only normal attacks',()=>{const b=new FieldBattle({player:[{type:6,count:1},{type:0,count:1}],enemy:[{type:0,count:1}]});const healer=b.units.find(u=>u.type===6),ally=b.units.find(u=>!u.side&&u.type===0);healer.x=200;healer.y=300;healer.clock=0;ally.x=220;ally.y=300;ally.hp=30;b.start();b.step(.1);assert.ok(ally.hp>30);assert.ok(b.effects.some(e=>e.kind==='heal'))});
test('cover absorbs finite damage and flying swords bypass it',()=>{const b=new FieldBattle({player:[{type:0,count:1}],enemy:[{type:1,count:1},{type:28,count:1}]});const t=b.units.find(u=>!u.side),a=b.units.find(u=>u.type===1),sword=b.units.find(u=>u.type===28);Object.assign(t,{x:500,y:300});Object.assign(a,{x:400,y:300});Object.assign(sword,{x:400,y:300});b.deployCover(450,300);const c=b.covers[0];b.hit(a,t);assert.ok(c.hp<260);const hp=c.hp;b.hit(sword,t);assert.equal(c.hp,hp)});
test('javelin soldiers exhaust four spears before switching to melee',()=>{const b=new FieldBattle({player:[{type:11,count:1}],enemy:[{type:0,count:1,level:80}]});const u=b.units.find(u=>!u.side),t=b.units.find(u=>u.side);Object.assign(u,{x:500,y:400});Object.assign(t,{x:550,y:400,atk:0,speed:0});b.start();for(let i=0;i<100;i++)b.step(.1);assert.equal(u.ammo,0);assert.equal(u.kind,'melee');assert.equal(u.range,20)});
test('hammer can destroy hostile cover without attacking friendly cover',()=>{const b=new FieldBattle({player:[{type:19,count:1}],enemy:[{type:0,count:1}]});const u=b.units[0];Object.assign(u,{x:400,y:400,clock:0});b.covers=[{x:420,y:400,hp:10,maxHp:10,owner:1},{x:390,y:400,hp:260,maxHp:260,owner:0}];b.start();b.step(.1);assert.equal(b.covers[0].hp,0);assert.equal(b.covers[1].hp,260)});

test('level and skill bonuses match additive base coefficients used by army preview',()=>{const base=new FieldBattle({player:[{type:0,count:1,level:1,skill:0}]}).units[0];const upgraded=new FieldBattle({player:[{type:0,count:1,level:3,skill:2}]}).units[0];assert.ok(Math.abs(upgraded.maxHp-base.maxHp*1.18)<1e-9);assert.ok(Math.abs(upgraded.atk-base.atk*1.18*1.1)<1e-9)});
test('prototype keys are not battlefield commands',()=>{const b=new FieldBattle({player:roster(10),enemy:roster(10)});b.start();for(const kind of ['constructor','toString','__proto__'])assert.equal(b.useSkill(kind),false);assert.deepEqual(b.cooldowns,{rally:0,heal:0});assert.ok(b.units.every(u=>u.boost===0))});

test('fixed combat clock produces identical outcome across display frame rates',()=>{const run=dt=>{const b=new FieldBattle({player:[{type:0,count:80,level:6},{type:1,count:20,level:6}],enemy:[{type:0,count:80,level:6},{type:1,count:20,level:6}],initialCap:60,seed:7319});b.start();for(let i=0;i<20000&&!b.result;i++)b.advance(dt);return b.summary()};const a=run(1/60);assert.ok(a.result);assert.deepEqual(run(1/30),a);assert.deepEqual(run(1/20),a)});

test('expedition commander experience bonus is bounded and cannot bypass growth through unlimited replay',()=>{const make=xp=>new FieldBattle({profile:{xp},player:[{type:0,count:1}],initialCap:1}).units[0];assert.equal(make(79*120).atk,make(1e9).atk);assert.ok(make(120).atk>make(0).atk);assert.ok(Number.isFinite(make(1e9).hp))});

test('spirit healing is local, single-target and never revives or heals self',()=>{
 const b=new FieldBattle({player:[{type:29,count:1,level:10},{type:0,count:2,level:10}],enemy:[{type:0,count:1,level:10}]});
 const medic=b.units.find(u=>!u.side&&u.type===29),allies=b.units.filter(u=>!u.side&&u.type===0),enemy=b.units.find(u=>u.side);
 Object.assign(medic,{x:200,y:300,clock:0,hp:20});Object.assign(enemy,{x:205,y:300,hp:10});
 Object.assign(allies[0],{x:450,y:300,hp:10});Object.assign(allies[1],{x:210,y:300,hp:0});
 assert.equal(b.support(medic),false);assert.equal(medic.hp,20);assert.equal(enemy.hp,10);assert.equal(allies[1].hp,0);
 allies[0].x=449;assert.equal(b.support(medic),true);assert.ok(allies[0].hp>10);assert.equal(medic.hp,20);assert.equal(b.support(medic),false);
 medic.clock=0;allies[0].hp=allies[0].maxHp-10;b.support(medic);assert.ok(allies[0].hp<=allies[0].maxHp);
});
test('repeated spirit aegis refreshes one bounded reduction rather than stacking invulnerability',()=>{
 const b=new FieldBattle({player:[{type:29,count:2,level:1},{type:0,count:1,level:40}],enemy:[{type:0,count:1,level:1}]});
 const medics=b.units.filter(u=>!u.side&&u.type===29),ally=b.units.find(u=>!u.side&&u.type===0),enemy=b.units.find(u=>u.side);
 Object.assign(ally,{x:250,y:300,hp:100});for(const u of medics){Object.assign(u,{x:240,y:300,clock:0});assert.equal(b.support(u),true)}
 assert.equal(ally.qiUntil,2);const before=ally.hp;b.hit(enemy,ally);assert.ok(Math.abs(before-ally.hp-enemy.atk*.78)<1e-8);
});

test('medic concentration applies equally to both sides and active heal does not consume its window',()=>{
 const rows=[{type:29,count:2,level:1},{type:0,count:1,level:30}],b=new FieldBattle({player:rows,enemy:rows});
 const gains=[];for(const side of [0,1]){const target=b.units.find(u=>u.side===side&&u.type===0),medics=b.units.filter(u=>u.side===side&&u.type===29);Object.assign(target,{x:300+side*600,y:400,hp:10});const local=[];for(const u of medics){Object.assign(u,{x:target.x-20,y:400,clock:0});const before=target.hp;assert.equal(b.support(u),true);local.push(target.hp-before)}gains.push(local);assert.equal(target.medicHealCount,2);assert.equal(target.medicWindowUntil,2)}
 assert.deepEqual(gains[0],gains[1]);assert.ok(Math.abs(gains[0][1]*2-gains[0][0])<1e-8);
 b.start();const target=b.units.find(u=>!u.side&&u.type===0),count=target.medicHealCount,until=target.medicWindowUntil;assert.equal(b.useSkill('heal'),true);assert.equal(target.medicHealCount,count);assert.equal(target.medicWindowUntil,until);
});
