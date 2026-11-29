import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeExpeditionProfile,activePosition} from '../src/expedition.js';
import {productionPositions} from '../src/map-camp-art.js';
import {CAMP} from '../src/expedition.js';
import {worldTransform} from '../src/expedition-art.js';
import {mountExpedition} from '../src/expedition-ui.js';
import {expeditionDOM} from './helpers/expedition-dom.mjs';
import {createTestSaveStore} from './helpers/save-session.mjs';
const SaveStore=await createTestSaveStore(['expedition-ui-lifecycle']);
function setup(t,options={}){const dom=expeditionDOM(),entries=new Map(),store=new SaveStore({getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)},'expedition-ui-lifecycle');let saved=normalizeExpeditionProfile(store.load()),failure=false,commits=0;const callbacks={};const mount=()=>mountExpedition(dom.app,{getProfile:()=>saved,commit:p=>{commits++;if(failure)return {ok:false,message:'test storage failure'};const ok=store.save(p);if(ok)saved=structuredClone(p);return {ok,message:store.status}},onGrowth:()=>{callbacks.growth=true;dom.app.innerHTML='<section>Growth</section>'},onSettings:()=>{callbacks.settings=true;dom.app.innerHTML='<section>Settings</section>'},...options});let dispose=mount();t.after(()=>{dispose();dom.restore()});return {...dom,get saved(){return saved},get commits(){return commits},readJournal:()=>structuredClone(store.load()),callbacks,setFailure:value=>failure=value,save(){dom.click('army');dom.click('map');return saved},remount(){dispose();dispose=mount()},dispose(){dispose()}}}
function tapAhead(s,dx=90,dy=0){const c=s.find('.exp-world'),p=activePosition(s.saved),tr=worldTransform(c,s.saved);c.fire('pointerup',{pointerId:99,clientX:(p.x+dx-tr.x)*tr.scale,clientY:(p.y+dy-tr.y)*tr.scale})}
function pressStick(s,id=1){const joy=s.find('.exp-joystick');joy.fire('pointerdown',{pointerId:id,clientX:joy.clientWidth*.9,clientY:joy.clientHeight*.5});return joy}
test('combat speed cycles from 1× and stays paused without writing a save',t=>{
 const s=setup(t);
 assert.equal(s.find('[data-exp="battle-speed"]'),null);
 s.advance(2);
 const joy=s.find('.exp-joystick');
 joy.fire('pointerdown',{pointerId:77,clientX:joy.clientWidth*(.5+.36*.8),clientY:joy.clientHeight*(.5-.36*.457)});
 for(let i=0;i<600&&!s.find('.exp-field');i++)s.frame();
 assert.ok(s.find('.exp-field'));
 assert.equal(s.find('[data-exp="battle-speed"]'),null);
 s.click('start-battle');
 const speed=()=>s.find('[data-battle-speed]').textContent;
 const seconds=()=>parseInt(s.find('#exp-battle-time').textContent,10);
 const commits=s.commits;
 assert.equal(speed(),'1×');
 for(const label of ['1.5×','2×','3×','1×','1.5×','2×','3×']){
  s.click('battle-speed');
  assert.equal(speed(),label);
 }
 s.advance(40,50);
 assert.ok(seconds()>=5&&seconds()<=6);
 s.click('pause');
 const pausedSeconds=seconds();
 s.advance(40,50);
 assert.equal(seconds(),pausedSeconds);
 assert.equal(speed(),'3×');
 s.click('pause');
 assert.equal(speed(),'3×');
 assert.equal(s.commits,commits);
 assert.deepEqual(s.errors,[]);
});
test('ordinary army→map repeated navigation keeps real world RAF and click movement alive',t=>{const s=setup(t);s.advance(2);for(let i=0;i<12;i++){s.click('army');s.advance(4);s.click('map');s.advance(2);const before=activePosition(s.save()).x;tapAhead(s,20);s.advance(8);assert.ok(activePosition(s.save()).x>before,`return ${i}`);assert.equal(s.errors.length,0);assert.ok(s.find('.exp-world'))}});
test('detached joystick capture cannot block map taps after army→map',t=>{const s=setup(t);s.advance(2);pressStick(s,7);s.click('army');s.endDetachedCapture(7);s.click('map');s.advance(2);const before=activePosition(s.save()).x;tapAhead(s);s.advance(12);assert.ok(activePosition(s.save()).x>before,'map taps must move after replaced joystick capture');assert.deepEqual(s.errors,[])});

test('old node events with reused pointer IDs cannot release the new joystick',t=>{const s=setup(t);s.advance(2);const oldJoy=pressStick(s,7),oldMap=s.find('.exp-world');s.click('army');s.click('map');const before=activePosition(s.saved).x;const newJoy=pressStick(s,7);for(const type of ['pointerup','pointercancel','lostpointercapture'])oldJoy.fire(type,{pointerId:7});oldJoy.fire('pointerdown',{pointerId:8,clientX:0,clientY:0});oldMap.fire('pointerup',{pointerId:9,clientX:0,clientY:0});s.advance(12);assert.equal(s.doc.captures.get(7),newJoy);newJoy.fire('pointerup',{pointerId:7});assert.ok(activePosition(s.save()).x>before);assert.deepEqual(s.errors,[])});
for(const action of ['camp','briefing','overview','pause'])test(`held touch → ${action} → map clears capture and accepts next touch`,t=>{const s=setup(t);s.advance(2);pressStick(s,3);s.click(action);assert.equal(s.doc.captures.size,0);if(action==='pause')s.click('pause');else if(s.find('[data-exp="map"]'))s.click('map');const before=activePosition(s.saved).x;const joy=pressStick(s,4);s.advance(10);joy.fire('pointerup',{pointerId:4});assert.ok(activePosition(s.save()).x>before);assert.deepEqual(s.errors,[])});
for(const signal of ['pointerup','pointercancel','lostpointercapture','blur','visibilitychange'])test(`${signal} releases capture, stops held keyboard/touch and resumes safely`,t=>{const s=setup(t);s.advance(2);let joy=pressStick(s,5);if(signal==='blur'||signal==='visibilitychange'){s.win.dispatchEvent({type:'keydown',key:'d'});if(signal==='blur')s.win.dispatchEvent({type:signal});else{s.doc.hidden=true;s.doc.dispatchEvent({type:signal});s.advance(20);s.doc.hidden=false;s.doc.dispatchEvent({type:signal})}}else joy.fire(signal,{pointerId:5});assert.equal(s.doc.captures.size,0);const start=activePosition(s.saved).x;s.advance(8);assert.equal(activePosition(s.save()).x,start,'released input must stay still');joy=pressStick(s,6);s.advance(10);joy.fire('pointerup',{pointerId:6});assert.ok(activePosition(s.save()).x>start);assert.deepEqual(s.errors,[])});
for(const route of ['growth','settings'])test(`${route} dispose/remount releases input, removes listeners and owns exactly one RAF`,t=>{const s=setup(t);for(let i=0;i<5;i++){s.advance(2);if(route==='settings')s.click('camp');else pressStick(s,20+i);s.click(route);assert.equal(s.callbacks[route],true);assert.equal(s.doc.captures.size,0);assert.equal(s.frames.size,0);assert.equal(s.win.listenerCount('keydown'),0);assert.equal(s.win.listenerCount('blur'),0);assert.equal(s.doc.listenerCount('visibilitychange'),0);s.remount();assert.equal(s.frames.size,1);assert.equal(s.win.listenerCount('keydown'),1);assert.equal(s.doc.listenerCount('visibilitychange'),1);const before=activePosition(s.saved).x;tapAhead(s,8);s.advance(5);assert.ok(activePosition(s.save()).x>before)}assert.deepEqual(s.errors,[])});
test('save failure releases capture, holds gameplay, and retries without granting or losing resources',t=>{const s=setup(t);s.advance(2);const before=structuredClone(s.saved);pressStick(s,41);s.setFailure(true);s.click('army');assert.ok(s.find('.exp-block'));assert.equal(s.doc.captures.size,0);s.win.dispatchEvent({type:'keydown',key:'d'});s.advance(90);assert.deepEqual(s.saved,before);s.click('army');assert.ok(s.find('.exp-block'));s.setFailure(false);s.click('retry-save');assert.equal(s.find('.exp-block'),null);tapAhead(s,30);s.advance(10);assert.ok(activePosition(s.save()).x>activePosition(before).x);assert.equal(s.saved.gold,before.gold);assert.equal(s.saved.expedition.food,before.expedition.food);assert.deepEqual(s.saved.expedition.army,before.expedition.army);assert.deepEqual(s.errors,[])});
test('failed training retries exactly once and detached repeated transaction clicks cannot charge twice',t=>{const s=setup(t);s.click('army');const before=structuredClone(s.saved),train=s.find('[data-exp="train-batch"]');s.setFailure(true);train.click();assert.ok(s.find('.exp-block'));assert.deepEqual(s.saved,before);train.click();s.setFailure(false);s.click('retry-save');const paid=structuredClone(s.saved);assert.equal(paid.expedition.army[0].trained,before.expedition.army[0].trained+1);assert.ok(paid.gold<before.gold);assert.equal(paid.expedition.food,before.expedition.food-2);train.click();assert.deepEqual(s.saved,paid);const current=s.find('[data-exp="train-batch"]');current.click();const twice=structuredClone(s.saved);current.click();assert.deepEqual(s.saved,twice);assert.equal(twice.expedition.army[0].trained,before.expedition.army[0].trained+2);assert.equal(twice.expedition.food,before.expedition.food-4);assert.deepEqual(s.errors,[])});
test('failed capture does not latch the controller, and zero-size canvas taps cannot corrupt targets',t=>{const s=setup(t);s.doc.captureError=true;assert.doesNotThrow(()=>pressStick(s,13));s.doc.captureError=false;const c=s.find('.exp-world');c.rect.width=c.rect.height=0;c.fire('pointerup',{pointerId:1,clientX:20,clientY:20});c.rect.width=844;c.rect.height=390;tapAhead(s,30);s.advance(10);assert.ok(activePosition(s.save()).x>180);assert.deepEqual(s.errors,[])});
test('first tap after map return/resize uses the new canvas projection before its first RAF',t=>{const s=setup(t);s.advance(2);s.click('army');s.click('map');const c=s.find('.exp-world');c.rect.width=1200;c.rect.height=700;const p=activePosition(s.saved),tr=worldTransform(c,s.saved);c.fire('pointerup',{pointerId:10,clientX:(p.x+40-tr.x)*tr.scale,clientY:(p.y-tr.y)*tr.scale});s.advance(30);assert.ok(Math.abs(activePosition(s.save()).x-(p.x+40))<7);assert.ok(Math.abs(activePosition(s.saved).y-p.y)<.1);assert.deepEqual(s.errors,[])});
test('automatic patrol encounter while holding joystick releases the removed capture through retreat and return',t=>{const s=setup(t);s.advance(2);const joy=s.find('.exp-joystick');joy.fire('pointerdown',{pointerId:77,clientX:joy.clientWidth*(.5+.36*.8),clientY:joy.clientHeight*(.5-.36*.457)});for(let i=0;i<600&&!s.find('.exp-field');i++)s.frame();assert.ok(s.find('.exp-field'),'natural held-stick march must reach a patrol');assert.equal(s.doc.captures.size,0);s.click('start-battle');s.advance(2);s.click('retreat');s.click('map');const before=activePosition(s.saved).x;const next=pressStick(s,78);s.advance(8);next.fire('pointerup',{pointerId:78});assert.ok(activePosition(s.save()).x>before);assert.deepEqual(s.errors,[])});
test('auto-return camp target survives render and menu visit without generating resources',t=>{const s=setup(t);s.advance(2);const start=structuredClone(s.saved);tapAhead(s,160);s.advance(70);s.save();const away=activePosition(s.saved).x;assert.ok(away>300);s.click('camp');assert.ok(s.find('.exp-world'),'remote camp action must route on world');s.click('army');s.click('map');s.advance(70);const arrived=s.save();assert.ok(activePosition(arrived).x<away-100);assert.ok(Math.abs(activePosition(arrived).x-activePosition(start).x)<8);assert.equal(arrived.gold,start.gold);assert.equal(arrived.expedition.food,start.expedition.food);assert.deepEqual(arrived.expedition.army,start.expedition.army);assert.deepEqual(s.readJournal(),arrived);assert.deepEqual(s.errors,[])});
test('held keyboard is cleared by army navigation while fresh keys still move the returned map',t=>{const s=setup(t);s.advance(2);s.win.dispatchEvent({type:'keydown',key:'d'});s.click('army');s.click('map');s.advance(12);assert.equal(activePosition(s.save()).x,180);s.win.dispatchEvent({type:'keydown',key:'d'});s.advance(12);s.win.dispatchEvent({type:'keyup',key:'d'});const arrived=s.save();assert.ok(activePosition(arrived).x>180);assert.deepEqual(s.readJournal(),arrived);assert.deepEqual(s.errors,[])});

test('tapping an existing farm opens camp nearby and routes a distant army home',t=>{
 const s=setup(t),farm=productionPositions(CAMP).farm;
 function tapFarm(){
  const here=activePosition(s.saved);
  tapAhead(s,farm.x-here.x,farm.y-here.y);
 }
 tapFarm();
 assert.ok(s.find('[data-exp="build-farm"]'));
 s.click('map');
 tapAhead(s,160);s.advance(70);s.save();
 assert.ok(activePosition(s.saved).x>CAMP.x+100);
 tapFarm();
 assert.ok(s.find('.exp-world'));
 s.advance(70);
 assert.ok(Math.abs(activePosition(s.save()).x-CAMP.x)<8);
 assert.deepEqual(s.errors,[]);
});

test('only a mouse hover highlights the farm at its own position and leaving clears it',t=>{
 const s=setup(t),canvas=s.find('.exp-world'),tr=worldTransform(canvas,s.saved);
 const farm=productionPositions(CAMP).farm,c=canvas.getContext('2d'),ellipses=[];
 c.ellipse=(x,y)=>ellipses.push([x,y]);
 const location={clientX:(farm.x-tr.x)*tr.scale,clientY:(farm.y-tr.y)*tr.scale};
 const hasFocus=()=>ellipses.some(([x,y])=>x===farm.x&&y===farm.y+12);
 canvas.fire('pointermove',{...location,pointerType:'touch'});s.frame();
 assert.equal(hasFocus(),false);
 canvas.fire('pointermove',{...location,pointerType:'mouse'});s.advance(75);
 assert.equal(hasFocus(),true);
 assert.equal(canvas.style.cursor,'pointer');
 ellipses.length=0;canvas.fire('pointerleave',{pointerType:'mouse'});s.frame();
 assert.equal(hasFocus(),false);assert.equal(canvas.style.cursor,'');
 assert.ok(s.find('.exp-world'));assert.deepEqual(s.errors,[]);
});
