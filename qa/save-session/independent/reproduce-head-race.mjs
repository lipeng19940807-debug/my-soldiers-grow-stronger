// Read-only to project files. Uses only an in-memory Storage, never browser data.
import assert from 'node:assert/strict';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=resolve(process.argv[2]||'/Users/lipeng1/Documents/Codex/2026-11-08/soldiers-region2/source');
const {SaveStore,validate}=await import(pathToFileURL(join(root,'src/save.js')));
const {normalizeProfile}=await import(pathToFileURL(join(root,'src/profile.js')));
const {fresh}=await import(pathToFileURL(join(root,'src/game.js')));
const {loadRegionProfile}=await import(pathToFileURL(join(root,'src/region-save-migration.js')));
const prefix='isolated.regions',legacyPrefix='isolated.legacy',trace=[];
const storage={map:new Map(),getItem(k){return this.map.get(k)??null},setItem(k,v){this.map.set(k,String(v))}};
const seed=new SaveStore(storage,prefix);seed.load();const profile=normalizeProfile(fresh());profile.gold=100;
for(let i=0;i<3;i++)assert.equal(seed.save(profile),true);
assert.equal(storage.getItem(prefix+'.head'),'2');
const a=new SaveStore(storage,prefix),pa=a.load(),b=new SaveStore(storage,prefix),pb=b.load();
const set=storage.setItem.bind(storage);let injected=false;
// Models A's agent being descheduled after its final assertCurrent and before
// its next Storage operation. B is an independently running browser agent.
storage.setItem=(k,v)=>{
 if(!injected&&k===prefix+'.head'){
  injected=true;trace.push({event:'A passed final compare; paused before head write',head:storage.getItem(k),gold:pa.gold});
  pb.gold+=1000;assert.equal(b.save(pb),true);trace.push({event:'B first save success',head:storage.getItem(k),revision:pb.revision,gold:pb.gold,status:b.status});
  pb.gold+=2000;assert.equal(b.save(pb),true);trace.push({event:'B second save success',head:storage.getItem(k),revision:pb.revision,gold:pb.gold,status:b.status});
  trace.push({event:'A resumes with stale head write',value:String(v)});
 }
 set(k,v);
};
pa.gold+=9;const aSaved=a.save(pa);trace.push({event:'A returns',saved:aSaved,status:a.status,head:storage.getItem(prefix+'.head')});
const refreshed=loadRegionProfile(storage,{prefix,legacyPrefix,normalize:normalizeProfile,validate});
trace.push({event:'normal region startup reload',ok:refreshed.ok,revision:refreshed.profile?.revision,gold:refreshed.profile?.gold});
const slots=[0,1,2].map(i=>{const p=JSON.parse(storage.getItem(prefix+'.slot'+i));return {slot:i,revision:p.revision,gold:p.gold,pending:p._pendingCommit??false}});
const regression=refreshed.ok&&refreshed.profile.gold!==pb.gold;
console.log(JSON.stringify({result:regression?'FAIL: latest successful commit is silently rolled back':'PASS',source:root,trace,slots,latestSuccessfulGold:pb.gold,loadedGold:refreshed.profile?.gold,syntheticInterleaving:true,actualBrowserConcurrencyVerified:false},null,2));
process.exitCode=regression?1:0;
