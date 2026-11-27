import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {fresh} from '../../src/game.js';
import {advanceWorld,createWorldStepper,expeditionCheckpoint,FORTS,normalizeExpeditionProfile,travelRegion} from '../../src/expedition.js';

const oldCheckout=process.argv[2];
const previous=oldCheckout?(await import(pathToFileURL(join(oldCheckout,'src/expedition.js')))).advanceWorld:advanceWorld;
const steps=3600;
const nativeClone=globalThis.structuredClone;
function run(initial,live){
 let p=nativeClone(initial),times=[],clones=0;
 const step=live?createWorldStepper():previous;
 globalThis.structuredClone=(...args)=>{clones++;return nativeClone(...args)};
 try{
  for(let i=0;i<steps;i++){
   const t=performance.now(),result=step(p,1/60,{active:true,vector:{x:i%120<60?1:-1,y:0},...(live?{includeNearby:false}:{})});
   if(!result.ok||result.encounter)throw Error(result.message||'测试路线遭遇敌人');
   p=result.profile;
   if(live&&(i+1)%300===0){
    const saved=expeditionCheckpoint(p);
    if(!saved.ok)throw Error(saved.message);
    p=saved.profile;
   }
   times.push(performance.now()-t);
  }
 }finally{globalThis.structuredClone=nativeClone}
 times.sort((a,b)=>a-b);
 return {p,clones,p95Ms:+times[Math.floor(steps*.95)].toFixed(5)};
}
const report={runtime:process.version,activeSeconds:60,hz:60,rounds:3,
 comparedWith:oldCheckout?'previous build':'current pure API',scope:'Node map simulation and validation, excluding rendering and actual disk writes',regions:{}};
for(const region of ['valley','north']){
 let p=normalizeExpeditionProfile(fresh());
 if(region==='north'){
  p.expedition.forts=FORTS.map(fort=>fort.id);
  p.expedition.player={x:FORTS[2].x,y:FORTS[2].y};
  p=travelRegion(p,'north').profile;
 }
 const rounds=[];
 for(let round=0;round<3;round++){
  const old=run(p,false),live=run(p,true);
  if(JSON.stringify(old.p)!==JSON.stringify(live.p))throw Error('新旧模拟终态不一致');
  rounds.push({previous:{clones:old.clones,p95Ms:old.p95Ms},live:{clones:live.clones,p95Ms:live.p95Ms}});
 }
 report.regions[region]=rounds;
}
console.log(JSON.stringify(report,null,2));
