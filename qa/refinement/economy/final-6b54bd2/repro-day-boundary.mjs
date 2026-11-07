import {execFileSync} from 'node:child_process';
import {writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
const root='/Users/lipeng1/Documents/Codex/2026-11-07/soldiers-world-feedback/source';
const {fresh}=await import(pathToFileURL(root+'/src/game.js'));
const {normalizeProfile}=await import(pathToFileURL(root+'/src/profile.js'));
const E=await import(pathToFileURL(root+'/src/expedition.js'));
let p=normalizeProfile(fresh());let out;
for(let frame=1;frame<=7201;frame++){
 const before={day:p.expedition.day,dayProgress:p.expedition.dayProgress,gold:p.gold,food:p.expedition.food,player:p.expedition.player};
 const r=E.advanceWorld(p,1/60,{active:true,target:E.CAMP});
 if(!r.ok){out={frame,dt:1/60,ok:r.ok,message:r.message,before,arithmeticNext:before.dayProgress+1/60,nextAtLeast120:before.dayProgress+1/60>=120,validateMaximum:119.999999999,source:'src/expedition.js:31 validate finite(dayProgress,119.999999999), line91 daily if>=120'};break;}
 p=r.profile;
}
if(!out)out={ok:true,day:p.expedition.day,dayProgress:p.expedition.dayProgress};
out={...out,commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),expeditionSha256:execFileSync('shasum',['-a','256','src/expedition.js'],{cwd:root,encoding:'utf8'}).trim()};
const output='/tmp/soldier-natural-60hz-20261107/final-6b54bd2/day-boundary.json';writeFileSync(output,JSON.stringify(out,null,2)+'\n');console.log(JSON.stringify({...out,output},null,2));
