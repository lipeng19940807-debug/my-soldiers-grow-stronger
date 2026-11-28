import test from 'node:test';
import assert from 'node:assert/strict';
import {createRegionEngine} from '../src/regions/region-engine.js';
import {regionState,regionEngine,validateRegions} from '../src/regions/registry.js';
import {defaultExpedition,beginEncounter,normalizeExpeditionProfile,FORTS} from '../src/expedition.js';
import {fresh} from '../src/game.js';
import {mountExpedition} from '../src/expedition-ui.js';
import {expeditionDOM} from './helpers/expedition-dom.mjs';

test('engine instance uses its map dimensions, region identity and supply links',()=>{
 const fort={id:'gate',x:250,y:180,enemyCount:8,levelCap:12};
 const relay={id:'relay',x:110,y:80,repairCost:{gold:2}};
 const engine=createRegionEngine({
  id:'test-map',configVersion:7,width:500,height:300,cell:50,sight:60,speed:100,
  actorRadius:10,supplyRadius:60,interactionRadius:80,obstacles:[],river:{x:470,width:15},bridges:[],
  camp:{id:'supply',x:60,y:80,safeRadius:70},exit:{id:'exit',x:28,y:80},
  forts:[fort],boss:{id:'boss',x:390,y:150,enemyCount:40,flankReduction:8,levelCap:15},
  outposts:[relay],events:[],patrolOrigins:[],supplyLinks:[{from:'supply',to:'relay'}],
 });
 const start=engine.createState();
 assert.ok(engine.validate(start));
 const repaired=engine.repairOutpost(start,'relay');
 assert.ok(repaired.ok);
 assert.deepEqual(start.outposts,[]);
 assert.deepEqual(engine.connectedOutposts(repaired.state).map(r=>r.id),['relay']);
 const cleared=engine.complete(repaired.state,'fort','gate');
 const boss=engine.targetFor(cleared,'fort','boss');
 assert.equal(boss.regionId,'test-map');
 assert.equal(boss.configVersion,7);
 assert.equal(boss.enemyCount,32);
 assert.equal(engine.levelCap(cleared),12);
 const a=engine.step(cleared,.25,{active:true,target:fort});
 assert.ok(a.state.player.x>start.player.x);
 assert.deepEqual(a,engine.step(JSON.parse(JSON.stringify(cleared)),.25,{active:true,target:fort}));
 assert.ok(engine.validate(a.state));
});
test('registry keeps north in its legacy key and rejects unknown regional payloads',()=>{
 const e=defaultExpedition();
 e.currentRegion='north';e.forts=FORTS.map(item=>item.id);
 assert.equal(regionState(e),e.north);
 assert.equal(regionEngine(e).config.id,'north');
 assert.equal(validateRegions(e),true);
 e.regions={future:e.north};
 assert.equal(validateRegions(e),false);
});
test('deployment changes keep the field, grid, and roster nodes connected',t=>{
 const dom=expeditionDOM();
 const p=normalizeExpeditionProfile(fresh());
 p.expedition.player={x:FORTS[0].x,y:FORTS[0].y};
 const pending=beginEncounter(p,'fort','fort1');
 assert.ok(pending.ok,pending.message);
 const dispose=mountExpedition(dom.app,{getProfile:()=>pending.profile,commit:()=>({ok:true})});
 t.after(()=>{dispose();dom.restore()});
 const canvas=dom.find('.exp-field'),roster=dom.find('.exp-form-roster'),cell=dom.find('[data-slot="4"]');
 for(let i=0;i<5;i++){
  cell.click();
  dom.click('order-hold');
  dom.click('order-intercept');
  dom.click('formation-cover');
  dom.click('formation-cover');
  assert.equal(dom.find('.exp-field'),canvas);
  assert.equal(dom.find('.exp-form-roster'),roster);
  assert.equal(dom.find('[data-slot="4"]'),cell);
 }
 assert.deepEqual(dom.errors,[]);
});
