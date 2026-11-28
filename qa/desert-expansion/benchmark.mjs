import {performance} from 'node:perf_hooks';
import {FieldBattle} from '../../src/field-battle.js';
import {WIDE_FIELD} from '../../src/field-geometry.js';
const scenarios=[
 {name:'mixed-contact',types:[0,1,2,6,7,21,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37]},
 {name:'chapter6-contact',types:[34,35,36,37]},
];
const results=[];
for(const scenario of scenarios){
 const roster=scenario.types.map((type,i)=>({type,count:Math.floor(600/scenario.types.length)+(i<600%scenario.types.length?1:0)}));
 const b=new FieldBattle({...WIDE_FIELD,player:roster,enemy:roster,playerCap:600,enemyCap:600,
  scenicField:true,site:'desert-citadel',seed:123,profile:{tree:{learned:['T32','T34','X33','X36'],buildings:{},recruited:[]}}});
 const bySide=[0,0];
 for(const u of b.units){
  const i=bySide[u.side]++,wing=i%2,row=Math.floor(i/2);
  u.squad=wing;
  u.x=b.width*.5+(u.side?1:-1)*(130+(row%20)*9);
  u.y=b.height*(wing?.598:.428)+(Math.floor(row/20)-7)*4;
 }
 if(bySide.some(n=>n!==600))throw Error('Unexpected deployment');
 b.start();
 const times=[];
 for(let frame=0;frame<300&&!b.result;frame++){
  const start=performance.now();
  b.advance(1/60,3);
  times.push(performance.now()-start);
 }
 times.sort((a,b)=>a-b);
 const q=p=>+times[Math.min(times.length-1,Math.floor(times.length*p))].toFixed(3);
 results.push({scenario:scenario.name,starting:bySide,simulated:b.time,frames:times.length,p50:q(.5),p95:q(.95),max:q(1),dead:b.dead});
}
console.log(JSON.stringify(results,null,2));
