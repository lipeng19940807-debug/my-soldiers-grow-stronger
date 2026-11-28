import {performance} from 'node:perf_hooks';
import {battlefieldSiteLayout,enforceFieldBounds} from '../src/field-geometry.js';
import {FieldBattle} from '../src/field-battle.js';
import {fresh} from '../src/game.js';
import {normalizeProfile} from '../src/profile.js';
import {PLAYABLE_TREE_NODES} from '../src/tree-data.js';
import fs from 'node:fs';
const results=[];
function run(count,terrain,mixed=false){
 const profile=normalizeProfile(fresh());
 const roster=mixed?Array.from({length:30},(_,type)=>({type,count:Math.floor(count/30)+(type<count%30?1:0)})):[{type:0,count:Math.floor(count*.6)},{type:1,count:Math.floor(count*.2)},{type:2,count:count-Math.floor(count*.6)-Math.floor(count*.2)}];
 if(mixed){profile.tree.learned=PLAYABLE_TREE_NODES.filter(n=>['T','X'].includes(n.lane)).map(n=>n.id);profile.tree.buildings=Object.fromEntries(PLAYABLE_TREE_NODES.filter(n=>n.lane==='B').map((n,i)=>[n.id,i]));profile.tree.recruited=PLAYABLE_TREE_NODES.filter(n=>n.lane==='U').map(n=>n.id)}
 const b=new FieldBattle({player:roster,enemy:roster,initialCap:count,terrain,seed:123,profile}),times=[];b.start();
 for(let i=0;i<900&&!b.result;i++){const start=performance.now();b.step(1/30);times.push(performance.now()-start)}
 times.sort((a,b)=>a-b);results.push({countPerSide:count,terrain,roster:mixed?'30 types with all current tree research':'basic melee/ranged/shield',steps:times.length,p50ms:+times[Math.floor(times.length*.5)].toFixed(3),p95ms:+times[Math.floor(times.length*.95)].toFixed(3),maxms:+times.at(-1).toFixed(3),result:b.result,active:b.summary().active});
}
// Measure actual display-frame simulation work: three fixed 60 Hz ticks per frame.
function runFullBattle(terrain,phase='contact',site=null){
 const profile=normalizeProfile(fresh());
 profile.tree.learned=PLAYABLE_TREE_NODES.filter(n=>['T','X'].includes(n.lane)).map(n=>n.id);
 const count=600, types=[0,1,2,6,7,21,23,24,25,26,27,28,29,30,31,32,33];
 const roster=types.map((type,i)=>({type,count:Math.floor(count/types.length)+(i<count%types.length?1:0)}));
 const battle=new FieldBattle({player:roster,enemy:roster,scenicField:true,wideField:true,playerCap:count,enemyCap:count,terrain,site,seed:123,profile});
 const lanes=site?battlefieldSiteLayout(battle).lanes:null;
 const bySide=[0,0];
 for(const unit of battle.units){
  const index=bySide[unit.side]++, wing=index%2, row=Math.floor(index/2);
  unit.squad=wing;
  unit.x=battle.width*.5+(unit.side?1:-1)*((phase==='approach'?1050:130)+(row%20)*9);
  unit.y=(lanes?.[wing].y??battle.height*(wing?.813:.477))+(Math.floor(row/20)-7)*4;
  if(site)enforceFieldBounds(battle,unit);
 }
 battle.start();
 if(bySide.some(n=>n!==count))throw new Error('600 active soldiers required on each side');
 const times=[];
 for(let frame=0;frame<300&&!battle.result;frame++){
  const start=performance.now();
  battle.advance(1/60,3);
  times.push(performance.now()-start);
 }
 times.sort((a,b)=>a-b);
 const ms=p=>+times[Math.min(times.length-1,Math.floor(times.length*p))].toFixed(3);
 return {countPerSide:count,terrain,phase,...(site?{site}:{}),seed:123,rosterTypes:types,rate:3,frames:times.length,simulatedSeconds:+battle.time.toFixed(2),meanMs:+(times.reduce((a,b)=>a+b,0)/times.length).toFixed(3),p50ms:ms(.5),p95ms:ms(.95),maxms:ms(1),activeAtEnd:battle.summary().active};
}
if(process.argv.includes('--600')){
 const results=process.argv.includes('--siege')?
  [runFullBattle('bridge','approach','north-pass'),runFullBattle('bridge','contact','north-pass'),
   runFullBattle('plain','approach','north-citadel'),runFullBattle('plain','contact','north-citadel')]:
  [runFullBattle('plain','approach'),runFullBattle('plain'),runFullBattle('bridge')];
 console.log(JSON.stringify({runtime:process.version,platform:process.platform,scope:'Node CPU simulation per 3x frame; two wings per side, no rendering or device measurement',results},null,2));
}else{
for(const count of [100,250,500])for(const terrain of ['plain','forest','bridge'])run(count,terrain);
for(const terrain of ['plain','bridge'])run(500,terrain,true);
const report={timestamp:new Date().toISOString(),runtime:process.version,platform:process.platform,scope:'Node CPU simulation only, up to 30 simulated seconds; no browser render, mobile device, thermal or TapTap host validation',results};
fs.mkdirSync('qa/world-overhaul',{recursive:true});fs.writeFileSync('qa/world-overhaul/performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
