import test from 'node:test';
import assert from 'node:assert/strict';
import {FieldBattle} from '../src/field-battle.js';
import {expeditionDOM} from './helpers/expedition-dom.mjs';
import {WIDE_FIELD} from '../src/field-geometry.js';
import {commandSquad,effectiveSquadOrder,receivesRally,restoreOrders,toggleFullAssault} from '../src/field-command.js';
import {bindCommandScroll,hitFriendlySquad} from '../src/expedition-command-ui.js';

function fixture(){
 const b=new FieldBattle({...WIDE_FIELD,scenicField:true,playerCap:9,enemyCap:1,
  player:[{type:2,count:12},{type:1,count:3}],enemy:[{type:0,count:1}],seed:2026});
 const slots=Array(9).fill(null);
 slots[1]={type:2,count:4,order:{kind:'hold',x:1750,y:1080}};
 slots[2]={type:2,count:2};
 slots[3]={type:1,count:3,order:{kind:'escort',targetSlot:1}};
 b.deployFormation(slots);b.arrangeEnemySquads();b.start();
 return b;
}
const member=(b,slot)=>b.units.find(u=>!u.side&&u.squad===slot);

test('regular rallies exclude assigned squads, temporary full assault and reset preserve previous orders',()=>{
 const b=fixture(),shield=member(b,1),free=member(b,2);
 b.setRally(2300,500);
 assert.ok(receivesRally(b,free));assert.ok(!receivesRally(b,shield));assert.ok(!receivesRally(b,member(b,3)));
 const move=commandSquad(b,2,{x:2900,y:800});
 assert.equal(move.kind,'advance');assert.ok(!receivesRally(b,free));
 assert.equal(commandSquad(b,1,null,3),null,'reject a two-squad escort loop');
 b.reinforceClock=5;member(b,3).x=1800;
 toggleFullAssault(b);assert.equal(effectiveSquadOrder(b,shield),null);assert.equal(b.rally,null);
 toggleFullAssault(b);assert.equal(effectiveSquadOrder(b,free),move);
 restoreOrders(b,2);assert.equal(b.squadOrders.has(2),false);assert.equal(b.squadOrders.get(3).targetSlot,1);
 commandSquad(b,3,{x:1600,y:900});commandSquad(b,1,null,3);
 assert.equal(restoreOrders(b,3),false,'single reset cannot form an escort loop');
 restoreOrders(b);assert.deepEqual(b.squadOrders,b.startingOrders);
});

test('reserves enter the smallest surviving same-type squad with its live order',()=>{
 const b=fixture(),updated=commandSquad(b,2,{x:1500,y:600});
 const next=b.nextId;
 for(const u of b.units.filter(u=>u.squad===1&&!u.side).slice(0,1))u.hp=0;
 b.fill(0);
 const arrival=b.units.find(u=>u.id===next);
 assert.equal(arrival.squad,2);assert.equal(effectiveSquadOrder(b,arrival),updated);
});

test('a guard can disengage from an in-range enemy and a flanking squad keeps its attack destination',()=>{
 const b=fixture(),archer=member(b,3),enemy=b.units.find(u=>u.side);
 Object.assign(archer,{x:1800,y:1000});Object.assign(enemy,{x:1900,y:1000,speed:0});
 commandSquad(b,3,{x:1800,y:750});
 for(let i=0;i<60;i++)b.step(1/60);
 assert.ok(archer.y<975);assert.equal(archer.lastAttack,undefined);
 const flank=member(b,2);
 Object.assign(flank,{x:2300,y:800});Object.assign(enemy,{x:2300,y:1050});
 commandSquad(b,2,{x:3100,y:650});
 for(let i=0;i<60;i++)b.step(1/60);
 assert.ok(flank.x>2310);assert.ok(flank.y<800);
});

test('the full width of a drawn friendly label has priority over soldier hit regions',()=>{
 const hits=[{slot:3,x:405,y:100,rx:16,ry:16},{slot:2,x:367,y:100,rx:42,ry:9,label:true}];
 assert.equal(hitFriendlySquad(hits,{x:405,y:108},1),2);
 assert.equal(hitFriendlySquad(hits,{x:405,y:108},2),3);
 assert.equal(hitFriendlySquad(hits,{x:440,y:108},1),null);
});

test('swiping nine squad badges scrolls the row and does not dispatch a squad command on release',t=>{
 const dom=expeditionDOM();t.after(()=>dom.restore());
 dom.app.innerHTML='<div class="row"><button>军</button></div>';
 const roster=dom.find('.row'),badge=dom.find('button');
 roster.rect.width=300;roster.scrollWidth=675;roster.scrollLeft=0;
 const reset=bindCommandScroll(roster);
 const data={pointerId:2,pointerType:'touch',button:0};
 badge.fire('pointerdown',{...data,clientX:180});
 badge.fire('pointermove',{...data,clientX:176});
 assert.equal(roster.scrollLeft,0);
 badge.fire('pointermove',{...data,clientX:95});
 badge.fire('lostpointercapture',data);
 roster.fire('pointermove',{...data,clientX:55});
 assert.equal(roster.scrollLeft,125);
 roster.fire('pointerup',data);
 assert.ok(badge.fire('click',{detail:1}).stopped);
 badge.fire('pointerdown',{...data,clientX:95});
 badge.fire('pointerup',data);
 assert.ok(!badge.fire('click',{detail:1}).stopped);
 reset();
 assert.equal(dom.doc.captures.size,0);
});
