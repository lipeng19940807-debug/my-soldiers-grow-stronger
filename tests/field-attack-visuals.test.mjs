import test from 'node:test';
import assert from 'node:assert/strict';
import {attackVisual,ATTACK_STYLES,drawAttack} from '../src/field-attack-visuals.js';
import {FieldBattle} from '../src/field-battle.js';
for(let type=0;type<30;type++)test(`type ${type} distinct valid attack presentation`,()=>{const e=attackVisual({type,ranged:![0,2,5,8,9,10,14,16,18,19,21,22,23,26,27].includes(type),side:0,x:10,y:20},{x:80,y:40});assert.equal(e.style,ATTACK_STYLES[type]);assert.ok(e.duration>0);const c=new Proxy({},{get:(_,k)=>k==='globalAlpha'?1:()=>{},set:()=>true});for(const life of[e.duration,e.duration*.5,.01])drawAttack(c,{...e,life},{ox:0,oy:0,scaleX:.4,scaleY:.2})});
test('empty javelin ammo changes visual to melee spear',()=>assert.equal(attackVisual({type:11,ranged:false},{x:1,y:2}).style,'spear'));
test('projectile remains presentation only and cannot deal a second hit',()=>{const b=new FieldBattle({player:[{type:1,count:1}],enemy:[{type:2,count:1}],seed:12});b.start();const [u,t]=b.units;u.x=500;t.x=620;u.y=t.y=450;u.clock=0;t.clock=10;b.step(1/60);const hp=t.hp,seed=b.seed;assert.ok(b.effects.some(e=>e.style==='stone'));for(let i=0;i<20;i++)b.step(1/60);assert.equal(t.hp,hp);assert.equal(b.seed,seed)});
