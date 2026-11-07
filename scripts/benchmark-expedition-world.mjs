import {performance} from 'node:perf_hooks';
import {fresh} from '../src/game.js';
import {normalizeExpeditionProfile,advanceWorld,validateExpedition} from '../src/expedition.js';
// Compare call pacing with identical simulation duration. Keep clone, validation,
// discovery, patrol motion and resource accounting inside the measured operation.
const results=[];
for(const hz of [10,60])for(const scenario of ['exploring','full-fog','rock-route']){
 const discovered=scenario==='full-fog';
 let p=normalizeExpeditionProfile(fresh());
 if(discovered)p.expedition.explored=Array.from({length:198},(_,i)=>i);
 if(scenario==='rock-route'){p.expedition.player={x:400,y:390};p.expedition.patrols.forEach(p=>{p.alive=false;p.respawnDay=999})}
 const times=[];
 for(let i=0;i<hz*60;i++){
  const start=performance.now();
  const input=scenario==='rock-route'?{active:true,target:{x:i%(hz*10)<hz*5?700:400,y:390}}:{active:true,vector:{x:i%(hz*4)<hz*2?1:-1,y:0}};
  const r=advanceWorld(p,1/hz,input);
  times.push(performance.now()-start);
  if(!r.ok)throw Error(r.message);p=r.profile;
 }
 if(!validateExpedition(p.expedition))throw Error('Invalid benchmark state');
 const total=times.reduce((a,b)=>a+b,0);times.sort((a,b)=>a-b);
 results.push({hz,scenario,discovered,steps:times.length,p50ms:+times[Math.floor(times.length*.5)].toFixed(4),p95ms:+times[Math.floor(times.length*.95)].toFixed(4),maxms:+times.at(-1).toFixed(4),cpuMsPerSimulatedSecond:+(total/60).toFixed(3),nominalMovementPixelsPerStep:150/hz});
}
console.log(JSON.stringify({runtime:process.version,platform:process.platform,scope:'Node world simulation only. 60 active seconds, no browser paint, mobile thermal or TapTap validation. 10Hz pacing moves 15 world pixels per update; 60Hz moves 2.5 pixels. Faster rendering alone cannot interpolate old 10Hz positions.',referenceParent60Hz:{p50ms:.025,p95ms:.039,maxms:.51},results},null,2));
