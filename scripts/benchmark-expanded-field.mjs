import {performance} from 'node:perf_hooks';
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
 const b=new FieldBattle({player:roster,enemy:roster,initialCap:count,terrain,seed:123,profile,width:2400,height:1350}),times=[];b.start();
 for(let i=0;i<1800&&!b.result;i++){const start=performance.now();b.step(1/30);times.push(performance.now()-start)}
 times.sort((a,b)=>a-b);results.push({countPerSide:count,terrain,roster:mixed?'30 types with all current tree research':'basic melee/ranged/shield',steps:times.length,p50ms:+times[Math.floor(times.length*.5)].toFixed(3),p95ms:+times[Math.floor(times.length*.95)].toFixed(3),maxms:+times.at(-1).toFixed(3),result:b.result,active:b.summary().active});
}
for(const count of [500])for(const terrain of ['plain','forest','bridge'])run(count,terrain);
for(const terrain of ['plain','bridge'])run(500,terrain,true);
const report={timestamp:new Date().toISOString(),runtime:process.version,platform:process.platform,scope:'Node CPU simulation only, expanded 2400x1350 battlefield, up to 60 simulated seconds; no browser render, mobile device, thermal or TapTap host validation',results};
fs.mkdirSync('qa/battlefield-expanded',{recursive:true});fs.writeFileSync('qa/battlefield-expanded/performance.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
