import test from 'node:test';import assert from 'node:assert/strict';
import {createFieldCamera,constrainCamera,cameraProjection,zoomCamera,panCamera,fieldPoint,insideField,bindFieldCamera} from '../src/field-camera.js';
import {fieldProjection} from '../src/expedition-battle-art.js';
import {FieldBattle} from '../src/field-battle.js';
import {DAMAGE_NUMBER_CAP,damageLabel} from '../src/field-damage.js';
for(const [w,h]of [[667,375],[844,390],[1280,720]])test(`projection and edge bounds ${w}x${h}`,()=>{const c=createFieldCamera(),b=fieldProjection(w,h);const x=b.ox+800*b.scaleX,y=b.oy+450*b.scaleY;zoomCamera(c,b,3,x,y);assert.equal(c.zoom,3);const p=cameraProjection(b,c),v=fieldPoint(p,x,y);assert.ok(Math.abs(v.x-800)<1e-9);assert.ok(Math.abs(v.y-450)<1e-9);panCamera(c,b,1e5,-1e5);assert.equal(c.x,800/3);assert.equal(c.y,900-450/3);zoomCamera(c,b,100);assert.equal(c.zoom,4);zoomCamera(c,b,.2);assert.deepEqual(c,createFieldCamera());assert.equal(insideField(b,0,0),false);});
class Fake extends EventTarget{constructor(){super();this.captured=new Set();this.clientWidth=844;this.clientHeight=390;}getBoundingClientRect(){return{left:0,top:0}}setPointerCapture(id){this.captured.add(id)}hasPointerCapture(id){return this.captured.has(id)}releasePointerCapture(id){this.captured.delete(id)}querySelector(){return null}querySelectorAll(){return []}emit(type,data){const e=new Event(type,{cancelable:true});Object.assign(e,data);this.dispatchEvent(e)}}
test('tap commands; drag, pinch, pointer cancel, loss, reset and pause guards never command',()=>{const f=new Fake(),c=createFieldCamera(),taps=[];let enabled=true;const input=bindFieldCamera(f,f,c,{base:()=>fieldProjection(844,390),enabled:()=>enabled,onTap:p=>taps.push(p)});const e=(type,id,x,y)=>f.emit(type,{pointerId:id,clientX:x,clientY:y,button:0});e('pointerdown',1,400,180);e('pointerup',1,400,180);assert.equal(taps.length,1);e('pointerdown',1,400,180);e('pointermove',1,450,180);e('pointerup',1,450,180);assert.equal(taps.length,1);e('pointerdown',1,350,180);e('pointerdown',2,450,180);e('pointermove',2,550,180);assert.equal(c.zoom,2);e('pointerup',2,550,180);e('pointerup',1,350,180);assert.equal(taps.length,1);for(const name of ['pointercancel','lostpointercapture']){e('pointerdown',1,400,180);e(name,1,400,180);e('pointerup',1,400,180)}e('pointerdown',1,400,180);input.reset();e('pointerup',1,400,180);enabled=false;e('pointerdown',1,400,180);e('pointerup',1,400,180);assert.equal(taps.length,1);input.dispose();assert.equal(f.captured.size,0)});
test('numbers reflect mitigated actual HP depletion, not base attack or overkill',()=>{const b=new FieldBattle({player:[{type:1,count:1}],enemy:[{type:2,count:1}],terrain:'forest'}),[u,t]=b.units;t.y=200;t.hp=100;t.guard=100;const before=t.hp;b.hit(u,t);assert.equal(b.damageNumbers[0].amount,before-t.hp);assert.ok(b.damageNumbers[0].amount<u.atk);const prior=b.damageNumbers[0].amount;t.hp=.125;b.hit(u,t);assert.ok(Math.abs(b.damageNumbers[0].amount-prior-.125)<1e-9);assert.equal(damageLabel(.125),'−0.1');assert.equal(damageLabel(.0035),'−0.0035');});
test('numbers are capped and expire without consuming attack effects',()=>{const b=new FieldBattle({player:[{type:0,count:500}],enemy:[{type:0,count:500}],initialCap:500});const u=b.units[0];for(const t of b.units.filter(u=>u.side))b.hit(u,t,.1);assert.equal(b.damageNumbers.length,DAMAGE_NUMBER_CAP);assert.equal(b.effects.length,0);b.start();for(let i=0;i<60;i++)b.step(1/60);assert.equal(b.damageNumbers.length,0);});
test('dense damage labels do not overlap or exceed drawing budget',async()=>{const {drawDamageNumbers}=await import('../src/field-damage.js');const drawn=[],ctx={save(){},restore(){},strokeText(){},fillText(text,x,y){drawn.push({text,x,y})}};const p={scaleX:1,scaleY:1,ox:0,oy:0},b={...p};const rows=Array.from({length:64},(_,i)=>({x:300+i%8*20,y:300+Math.floor(i/8)*15,life:.8,duration:.9,amount:1234,side:i%2}));drawDamageNumbers(ctx,rows,p,b,4);assert.ok(drawn.length>0&&drawn.length<=24);for(let i=0;i<drawn.length;i++)for(let j=0;j<i;j++)assert.ok(Math.abs(drawn[i].x-drawn[j].x)>=55.5||Math.abs(drawn[i].y-drawn[j].y)>=23);});

test('camera clamps exact zero centers without jumping to center',()=>{const c={zoom:4,x:0,y:0};constrainCamera(c);assert.deepEqual(c,{zoom:4,x:200,y:112.5})});

test('the wide minimap returns to close view and moves only the camera',()=>{
 const width=4320,height=2160;
 const f=new Fake(),camera=createFieldCamera({width,height},1.6),rallies=[];
 const map=new Fake();
 map.querySelector=()=>({getBoundingClientRect:()=>({left:320,top:330,width:160,height:50})});
 const overview=new Fake();
 overview.dataset={camera:'reset'};
 f.querySelector=selector=>selector==='[data-camera-map]'?map:selector==='[data-camera="reset"]'?overview:null;
 f.querySelectorAll=()=>[overview];
 const base=()=>({fieldWidth:width,fieldHeight:height,scaleX:844/width,scaleY:390/height,ox:0,oy:0});
 const input=bindFieldCamera(f,f,camera,{base,homeZoom:1.6,onTap:p=>rallies.push(p)});
 assert.equal(overview.textContent,'全图');
 overview.emit('click',{});
 assert.equal(camera.zoom,1);
 assert.equal(overview.textContent,'交锋');
 map.emit('click',{detail:1,clientX:475,clientY:372});
 assert.equal(camera.zoom,1.6);
 assert.equal(camera.x,width-width/3.2);
 assert.equal(camera.y,height-height/3.2);
 const world=fieldPoint(cameraProjection(base(),camera),800,300);
 assert.ok(world.x>3510&&world.y>1755);
 assert.deepEqual(rallies,[]);
 overview.emit('click',{});
 overview.emit('click',{});
 assert.deepEqual(camera,createFieldCamera({width,height},1.6));
 input.dispose();
});
