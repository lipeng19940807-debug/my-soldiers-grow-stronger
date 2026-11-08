import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {normalizeProfile} from '../src/profile.js';
import {SaveStore as RealSaveStore,validate} from '../src/save.js';
import {acquireSaveSession} from '../src/save-session.js';
import {FakeLockManager,createTestSaveStore} from './helpers/save-session.mjs';
import {beginEncounter} from '../src/expedition.js';
import {restoreWithBackup} from '../src/expedition-restore.js';
import {loadRegionProfile,importRegionProfile,exportRegionProfile,REGION_SAVE_PREFIX,LEGACY_SAVE_PREFIX} from '../src/region-save-migration.js';

const prefix='migration-test.regions',legacyPrefix='migration-test.legacy';
const SaveStore=await createTestSaveStore([prefix,REGION_SAVE_PREFIX]);
const options={prefix,legacyPrefix,session:SaveStore.sessionFor(prefix),normalize:normalizeProfile,validate,validateLegacy:p=>validate(p)&&(!p.expedition||p.expedition.version===1)};
class Memory {
 map=new Map();reads=[];writes=[];
 getItem(key){this.reads.push(key);return this.map.get(key)??null}
 setItem(key,value){this.writes.push(key);this.map.set(key,String(value))}
}
const snapshot=(storage,name)=>({head:storage.getItem(name+'.head'),slots:[0,1,2].map(i=>storage.getItem(name+'.slot'+i))});
const bytes=storage=>JSON.stringify([...storage.map]);
function legacy(){
 const p=normalizeProfile(fresh()),e=p.expedition;
 e.version=1;delete e.currentRegion;delete e.north;
 p.gold=543;p.xp=900;p.materials=87;p.spirit=36;p.revision=22;
 e.food=345;e.day=8;e.dayProgress=11.5;e.forts=['fort1'];e.events=['event1'];e.explored=[1,2,22];
 e.production={farm:3,shop:2};e.player={x:650,y:700};e.patrols[0].alive=false;e.patrols[0].respawnDay=11;
 e.army[0].trained=20;e.army[0].deployed=15;e.supportUsed=2;e.encounterSerial=7;
 e.lastSettlement={id:'exp-7319-7',result:'win'};
 assert.equal(validate(p),true);return p;
}
function seed(storage,name,p,{slot=0,raw=JSON.stringify(p)}={}){
 storage.setItem(name+'.head',String(slot));storage.setItem(name+'.slot'+slot,raw);
}
function legacyMemory(){const storage=new Memory(),p=legacy();seed(storage,legacyPrefix,p);return {storage,p}}
function started(){const storage=new Memory(),result=loadRegionProfile(storage,options);assert.equal(result.ok,true,result.message);return {storage,...result}}
function blocked(result,code){assert.equal(result.ok,false);assert.equal(result.code,code);assert.equal(result.profile,undefined);assert.equal(result.store?.blocked,true);}

test('region migration defaults use a separate namespace',()=>{
 assert.equal(REGION_SAVE_PREFIX,'dadao.regions.save');assert.equal(LEGACY_SAVE_PREFIX,'dadao.save');
 const storage=new Memory(),r=loadRegionProfile(storage,{session:SaveStore.sessionFor(REGION_SAVE_PREFIX),normalize:normalizeProfile,validate});
 assert.equal(r.ok,true,r.message);assert.equal(storage.map.has(REGION_SAVE_PREFIX+'.head'),true);assert.equal(storage.map.has(LEGACY_SAVE_PREFIX+'.head'),false);
});

test('first legacy migration archives every raw byte before normalize, preserving valley and global resources',()=>{
 const {storage,p}=legacyMemory();
 storage.setItem(legacyPrefix+'.slot0',JSON.stringify(p,null,2)+'\n');
 storage.setItem(legacyPrefix+'.slot1',JSON.stringify({...p,revision:10,gold:321}));
 storage.setItem(legacyPrefix+'.slot2','{truncated old slot\n');
 const original=snapshot(storage,legacyPrefix),before=structuredClone(p);let calls=0;
 const result=loadRegionProfile(storage,{...options,normalize(input){
  calls++;const backup=JSON.parse(storage.getItem(prefix+'.migration-backup'));
  assert.deepEqual({head:backup.head,slots:backup.slots},original);
  assert.notEqual(input,p);return normalizeProfile(input);
 }});
 assert.equal(result.ok,true,result.message);assert.equal(calls,1);assert.equal(result.migrated,true);assert.equal(result.source,'legacy');
 assert.equal(result.profile.expedition.version,2);assert.equal(result.profile.expedition.currentRegion,'valley');assert.ok(result.profile.expedition.north);
 for(const [key,value] of Object.entries(before.expedition))if(key!=='version')assert.deepEqual(result.profile.expedition[key],value,key);
 for(const key of ['gold','xp','materials','spirit','items','tree'])assert.deepEqual(result.profile[key],before[key],key);
 assert.equal(result.profile.revision,before.revision+1);assert.deepEqual(p,before);assert.deepEqual(snapshot(storage,legacyPrefix),original);
 assert.deepEqual(new SaveStore(storage,prefix).load(),result.profile);
 const firstWrite=storage.writes.findIndex(key=>key.startsWith(prefix));assert.equal(storage.writes[firstWrite],prefix+'.migration-backup');
});

test('pending valley encounter survives v1 migration unchanged',()=>{
 const storage=new Memory(),p=legacy();p.expedition.forts=[];p.expedition.lastSettlement=null;
 const encounter=beginEncounter(p,'fort','fort1');assert.equal(encounter.ok,true,encounter.message);
 const old=encounter.profile;old.expedition.version=1;delete old.expedition.currentRegion;delete old.expedition.north;
 seed(storage,legacyPrefix,old);
 const result=loadRegionProfile(storage,options);assert.equal(result.ok,true,result.message);
 assert.deepEqual(result.profile.expedition.pendingEncounter,old.expedition.pendingEncounter);assert.deepEqual(result.profile.expedition.army,old.expedition.army);
});

test('pre-expedition schema1 saves migrate without losing original resources',()=>{
 const storage=new Memory(),p={...fresh(),gold:710,xp:12};seed(storage,legacyPrefix,p);
 const result=loadRegionProfile(storage,options);assert.equal(result.ok,true,result.message);assert.equal(result.profile.gold,710);assert.equal(result.profile.xp,12);assert.equal(result.profile.expedition.version,2);
});

test('fresh normalized progress is usable only after a verified journal commit',()=>{
 const {storage,profile,source,migrated}=started();assert.equal(source,'fresh');assert.equal(migrated,false);assert.equal(profile.expedition.version,2);
 assert.deepEqual(new SaveStore(storage,prefix).load(),profile);
 assert.deepEqual(JSON.parse(storage.getItem(prefix+'.migration-backup')).slots,[null,null,null]);
});

test('a valid legacy fallback can be recovered while the damaged head and all slots remain backed up',()=>{
 const {storage,p}=legacyMemory();storage.setItem(legacyPrefix+'.head','broken');storage.setItem(legacyPrefix+'.slot1',JSON.stringify({...p,revision:40,gold:901}));
 const original=snapshot(storage,legacyPrefix),result=loadRegionProfile(storage,options);
 assert.equal(result.ok,true,result.message);assert.equal(result.recovered,true);assert.equal(result.profile.gold,901);
 const backup=JSON.parse(storage.getItem(result.backupKey));assert.deepEqual({head:backup.head,slots:backup.slots},original);assert.deepEqual(snapshot(storage,legacyPrefix),original);
});

test('damaged legacy data and uncommitted-only journals never become a fresh playable save',()=>{
 for(const kind of ['broken','empty','pending','head-only']){
  const storage=new Memory();
  if(kind==='head-only')storage.setItem(legacyPrefix+'.head','2');
  else storage.setItem(legacyPrefix+'.slot0',kind==='broken'?'bad':kind==='empty'?'':JSON.stringify({...legacy(),_pendingCommit:true}));
  const before=bytes(storage),result=loadRegionProfile(storage,options);blocked(result,'invalid-legacy');assert.equal(bytes(storage),before);assert.equal(result.rawBackup.prefix,legacyPrefix);
 }
});

test('future schemas or expedition versions cannot fall back to a valid older legacy record',()=>{
 for(const future of [{schema:2},{expedition:{...legacy().expedition,version:999}}]){
  const {storage,p}=legacyMemory();seed(storage,legacyPrefix,{...p,...future},{slot:1});
  const before=bytes(storage),result=loadRegionProfile(storage,options);blocked(result,'unsupported-version');assert.equal(bytes(storage),before);
 }
});

test('v2 in the old namespace is protected instead of silently re-imported or reset',()=>{
 const storage=new Memory();seed(storage,legacyPrefix,normalizeProfile(legacy()));
 const before=bytes(storage),result=loadRegionProfile(storage,options);blocked(result,'unsupported-legacy-version');assert.equal(bytes(storage),before);
});

test('throwing or silently dropped backup writes stop before any new journal write',()=>{
 for(const mode of ['throw','silent']){
  const {storage}=legacyMemory(),before=bytes(storage),set=storage.setItem.bind(storage);
  storage.setItem=(key,value)=>{if(key===prefix+'.migration-backup'){if(mode==='throw')throw Error('quota');return}set(key,value)};
  const result=loadRegionProfile(storage,options);blocked(result,'backup-write-failed');assert.equal(bytes(storage),before);assert.equal(storage.map.has(prefix+'.head'),false);
 }
});

test('corrupted backup readback stops before normalization and before a playable profile exists',()=>{
 const {storage}=legacyMemory(),set=storage.setItem.bind(storage);let normalized=false;
 storage.setItem=(key,value)=>set(key,key===prefix+'.migration-backup'?value+'broken':value);
 const result=loadRegionProfile(storage,{...options,normalize:p=>{normalized=true;return normalizeProfile(p)}});
 blocked(result,'backup-write-failed');assert.equal(normalized,false);assert.equal(storage.map.has(prefix+'.head'),false);
 const writes=storage.writes.length;blocked(loadRegionProfile(storage,options),'invalid-migration-backup');assert.equal(storage.writes.length,writes);
});

test('a migration normalizer may mutate only its copy and a failure preserves original journal bytes',()=>{
 const {storage}=legacyMemory(),original=snapshot(storage,legacyPrefix);
 const result=loadRegionProfile(storage,{...options,normalize(input){input.gold=0;input.expedition.army={};throw Error('unexpected')}});
 blocked(result,'normalization-failed');assert.deepEqual(snapshot(storage,legacyPrefix),original);assert.equal(storage.map.has(prefix+'.head'),false);
 assert.deepEqual(JSON.parse(storage.getItem(prefix+'.migration-backup')).slots,original.slots);
});

test('invalid normalized output is rejected before journal staging',()=>{
 const {storage}=legacyMemory(),result=loadRegionProfile(storage,{...options,normalize:p=>({...normalizeProfile(p),gold:-1})});
 blocked(result,'invalid-normalized');assert.equal(storage.map.has(prefix+'.slot0'),false);
});

test('failed first record writes can retry only the frozen migration backup, ignoring later old-tab changes',()=>{
 const {storage,p}=legacyMemory(),set=storage.setItem.bind(storage);
 storage.setItem=(key,value)=>{if(key.startsWith(prefix+'.slot'))throw Error('disk');set(key,value)};
 const first=loadRegionProfile(storage,options);blocked(first,'save-failed');const backup=storage.getItem(prefix+'.migration-backup');
 storage.setItem=set;seed(storage,legacyPrefix,{...p,gold:9999,revision:300});
 storage.reads=[];const retry=loadRegionProfile(storage,options);assert.equal(retry.ok,true,retry.message);assert.equal(retry.profile.gold,p.gold);assert.equal(storage.getItem(prefix+'.migration-backup'),backup);
 assert.equal(storage.reads.some(key=>key.startsWith(legacyPrefix)),false);
});

test('throwing or silent head commit failures never succeed and reentry never re-imports old progress',()=>{
 for(const mode of ['throw','silent']){
  const {storage}=legacyMemory(),original=snapshot(storage,legacyPrefix),set=storage.setItem.bind(storage);
  storage.setItem=(key,value)=>{if(key===prefix+'.head'){if(mode==='throw')throw Error('head failed');return}set(key,value)};
  blocked(loadRegionProfile(storage,options),'save-failed');assert.deepEqual(snapshot(storage,legacyPrefix),original);
  assert.equal(storage.getItem(prefix+'.head'),null);assert.equal(JSON.parse(storage.getItem(prefix+'.slot0'))._pendingCommit,true);
  storage.setItem=set;storage.reads=[];const writes=storage.writes.length;
  blocked(loadRegionProfile(storage,options),'invalid-current');assert.equal(storage.reads.some(key=>key.startsWith(legacyPrefix)),false);assert.equal(storage.writes.length,writes);
 }
});

test('new corrupted, missing or future head never falls back to legacy or an older valid new slot',()=>{
 for(const kind of ['broken-slot','invalid-head','missing-head','future-head','future-backup']){
  const {storage,p}=legacyMemory(),current=normalizeProfile(p);seed(storage,prefix,current);
  if(kind==='broken-slot')storage.setItem(prefix+'.slot0','broken');
  if(kind==='invalid-head')storage.setItem(prefix+'.head','unexpected');
  if(kind==='missing-head')storage.map.delete(prefix+'.head');
  if(kind==='future-head')seed(storage,prefix,{...current,expedition:{...current.expedition,version:3}},{slot:1});
  if(kind==='future-backup')storage.setItem(prefix+'.slot2',JSON.stringify({...current,schema:7,_pendingCommit:true}));
  const before=bytes(storage);storage.reads=[];const result=loadRegionProfile(storage,options);
  blocked(result,kind.startsWith('future')?'unsupported-version':'invalid-current');assert.equal(bytes(storage),before);
  assert.equal(storage.reads.some(key=>key.startsWith(legacyPrefix)),false);assert.equal(result.rawBackup.prefix,prefix);
 }
});

test('successful migration is idempotent and later old-tab progress is not merged or even read',()=>{
 const {storage,p}=legacyMemory(),first=loadRegionProfile(storage,options);assert.equal(first.ok,true,first.message);
 const backup=storage.getItem(prefix+'.migration-backup');seed(storage,legacyPrefix,{...p,gold:9999,revision:300});
 const before=bytes(storage);storage.reads=[];const again=loadRegionProfile(storage,options);
 assert.equal(again.ok,true,again.message);assert.equal(again.migrated,false);assert.equal(again.source,'regions');assert.deepEqual(again.profile,first.profile);
 assert.equal(storage.reads.some(key=>key.startsWith(legacyPrefix)),false);assert.equal(bytes(storage),before);assert.equal(storage.getItem(prefix+'.migration-backup'),backup);
});

test('new storage read errors are not mistaken for an empty save',()=>{
 const storage=new Memory();storage.getItem=()=>{const error=Error('denied');error.name='SecurityError';throw error};
 const result=loadRegionProfile(storage,options);assert.equal(result.ok,false);assert.equal(result.code,'storage-unavailable');assert.equal(result.profile,undefined);assert.equal(storage.writes.length,0);
});

test('concurrent new-namespace writes during normalization cannot be overwritten',()=>{
 const {storage}=legacyMemory();let competing;
 const result=loadRegionProfile(storage,{...options,normalize:p=>{competing=normalizeProfile({...p,gold:987});seed(storage,prefix,competing);return normalizeProfile(p)}});
 blocked(result,'concurrent-change');assert.deepEqual(new SaveStore(storage,prefix).load(),competing);
});

test('corrupt or mismatched migration backups are never replaced or re-sourced from legacy',()=>{
 for(const value of ['broken',JSON.stringify({format:'dadao.regions.migration-backup',version:2,legacyPrefix,head:null,slots:[null,null,null]}),JSON.stringify({format:'dadao.regions.migration-backup',version:1,legacyPrefix:'different',head:null,slots:[null,null,null]})]){
  const {storage}=legacyMemory();storage.setItem(prefix+'.migration-backup',value);const before=bytes(storage);storage.reads=[];
  const result=loadRegionProfile(storage,options);blocked(result,'invalid-migration-backup');assert.equal(bytes(storage),before);assert.equal(storage.reads.some(key=>key.startsWith(legacyPrefix)),false);assert.equal(result.rawBackup.migrationBackup,value);
 }
});

test('plain v1 import upgrades and replaces balances without mutating the supplied object',()=>{
 const {storage,store,profile}=started();profile.gold=8000;assert.equal(store.save(profile),true);
 const incoming=legacy(),before=structuredClone(incoming),result=importRegionProfile(store,incoming,options);
 assert.equal(result.ok,true,result.message);assert.equal(result.profile.gold,incoming.gold);assert.equal(result.profile.expedition.food,incoming.expedition.food);
 assert.equal(result.profile.expedition.version,2);assert.deepEqual(incoming,before);assert.deepEqual(new SaveStore(storage,prefix).load(),result.profile);
});

test('v2 plain export and snapshot-v1 envelope import preserve both independent region states',()=>{
 const {storage,store}=started(),incoming=normalizeProfile(legacy());
 incoming.expedition.forts=['fort1','fort2','fort3'];incoming.expedition.currentRegion='north';incoming.expedition.north.explored=[0,1,18];
 const before=structuredClone(incoming),raw=exportRegionProfile(incoming,{validate});assert.deepEqual(JSON.parse(raw),before);
 for(const serialized of [raw,JSON.stringify({format:'soldiers.snapshot',version:1,profile:incoming,createdAt:123})]){
  const result=importRegionProfile(store,serialized,options);assert.equal(result.ok,true,result.message);
  assert.deepEqual(result.profile.expedition,incoming.expedition);assert.deepEqual(new SaveStore(storage,prefix).load().expedition,incoming.expedition);
 }
 assert.deepEqual(incoming,before);
});

test('invalid and future imports cannot be normalized away or block an otherwise healthy store',()=>{
 const {storage,store}=started();let called=0;
 for(const input of ['{broken',{...legacy(),gold:-1},{...legacy(),schema:2},{...legacy(),expedition:{...legacy().expedition,version:999}},{format:'soldiers.snapshot',version:2,profile:legacy()}]){
  const before=bytes(storage),result=importRegionProfile(store,input,{...options,normalize:p=>{called++;return normalizeProfile(p)}});
  assert.equal(result.ok,false);assert.equal(result.profile,undefined);assert.equal(bytes(storage),before);assert.equal(store.blocked,false);
 }
 assert.equal(called,0);
});

test('an import head failure leaves the prior committed profile playable and the input unchanged',()=>{
 const {storage,store,profile}=started(),incoming=legacy(),before=structuredClone(incoming),set=storage.setItem.bind(storage);
 storage.setItem=(key,value)=>{if(key===prefix+'.head')throw Error('failed');set(key,value)};
 const result=importRegionProfile(store,incoming,options);assert.equal(result.ok,false);assert.equal(result.code,'save-failed');assert.deepEqual(incoming,before);
 assert.deepEqual(new SaveStore(storage,prefix).load(),profile);
});

test('explicit import can recover a blocked namespace and archives all its original bytes',()=>{
 const storage=new Memory();storage.setItem(prefix+'.head','0');storage.setItem(prefix+'.slot0','damaged');
 const original=snapshot(storage,prefix),result=loadRegionProfile(storage,options);blocked(result,'invalid-current');
 const restored=importRegionProfile(result.store,JSON.stringify(legacy()),options);assert.equal(restored.ok,true,restored.message);
 assert.deepEqual(JSON.parse(storage.getItem(prefix+result.store.damagedBackupKey)),original);assert.equal(result.store.blocked,false);
 assert.deepEqual(new SaveStore(storage,prefix).load(),restored.profile);
});

test('stale-tab import is rejected without merging or replacing another tab commit',()=>{
 const {storage,store,profile}=started(),other=new SaveStore(storage,prefix),updated=other.load();updated.gold=199;assert.equal(other.save(updated),true);
 const result=importRegionProfile(store,legacy(),options);assert.equal(result.ok,false);assert.match(result.message,/其他页面/);
 assert.deepEqual(new SaveStore(storage,prefix).load(),updated);assert.notEqual(profile.gold,updated.gold);
});

test('a store that reports success without actually committing cannot unlock gameplay',()=>{
 const storage=new Memory();
 const result=loadRegionProfile(storage,{...options,createStore(s,p,settings){const store=new SaveStore(s,p,settings);store.save=()=>true;return store}});
 blocked(result,'commit-unverified');assert.equal(storage.getItem(prefix+'.head'),null);
});

test('fresh initialization is also blocked when its head cannot be committed',()=>{
 const storage=new Memory(),set=storage.setItem.bind(storage);
 storage.setItem=(key,value)=>{if(key===prefix+'.head')return;set(key,value)};
 blocked(loadRegionProfile(storage,options),'save-failed');assert.equal(storage.getItem(prefix+'.head'),null);
});

test('unreadable import confirmation blocks stale gameplay until startup verifies the actual commit',()=>{
 const {storage,store}=started(),incoming=legacy(),restore=store.restore.bind(store),get=storage.getItem.bind(storage),before=snapshot(storage,prefix);
 let afterCommit,writesAfterCommit;
 store.restore=p=>{const saved=restore(p);afterCommit=bytes(storage);writesAfterCommit=storage.writes.length;storage.getItem=key=>{if(key===prefix+'.head')throw Error('read denied: private-session-token');return get(key)};return saved};
 const result=importRegionProfile(store,incoming,options);assert.equal(result.ok,false);assert.equal(result.code,'commit-unverified');assert.equal(store.blocked,true);assert.equal(result.profile,undefined);
 assert.equal(result.rawBackup.format,'dadao.regions.import-rescue');assert.equal(result.rawBackup.version,1);assert.equal(result.rawBackup.prefix,prefix);
 assert.deepEqual(result.rawBackup.beforeImport,{...before,readErrors:[]});assert.equal(result.rawBackup.head,null);
 assert.deepEqual(result.rawBackup.slots,[0,1,2].map(i=>storage.map.get(prefix+'.slot'+i)??null));assert.deepEqual(result.rawBackup.readErrors,[{key:'.head',code:'read-failed'}]);
 assert.equal(result.error.rawBackup,result.rawBackup);assert.equal(JSON.stringify(result.error).includes('beforeImport'),false);assert.equal(String(result.error).includes(before.slots[0]),false);
 assert.equal(JSON.stringify(result.rawBackup).includes('private-session-token'),false);assert.equal(bytes(storage),afterCommit);assert.equal(storage.writes.length,writesAfterCommit);
 storage.getItem=get;const refreshed=loadRegionProfile(storage,options);assert.equal(refreshed.ok,true,refreshed.message);assert.equal(refreshed.profile.gold,incoming.gold);
});

test('rescue retains the before-import journal even when every post-commit read fails',()=>{
 const {storage,store}=started(),before=snapshot(storage,prefix),get=storage.getItem.bind(storage),restore=store.restore.bind(store);
 let postReads=[],committedBytes,committedWrites;
 storage.setItem('unrelated.session','unrelated-private-secret');
 store.restore=p=>{const saved=restore(p);committedBytes=bytes(storage);committedWrites=storage.writes.length;storage.getItem=key=>{postReads.push(key);throw Error('denied with unrelated-private-secret')};return saved};
 const result=importRegionProfile(store,legacy(),options);assert.equal(result.code,'commit-unverified');
 assert.deepEqual(result.rawBackup.beforeImport,{...before,readErrors:[]});assert.equal(result.rawBackup.head,null);assert.deepEqual(result.rawBackup.slots,[null,null,null]);
 assert.deepEqual(result.rawBackup.readErrors,['.head','.slot0','.slot1','.slot2'].map(key=>({key,code:'read-failed'})));
 assert.deepEqual(postReads,[prefix+'.head',prefix+'.head',prefix+'.slot0',prefix+'.slot1',prefix+'.slot2']);assert.equal(JSON.stringify(result.rawBackup).includes('unrelated-private-secret'),false);
 assert.equal(bytes(storage),committedBytes);assert.equal(storage.writes.length,committedWrites);storage.getItem=get;
});

test('a transient verification failure captures exact current bytes without retrying the import',()=>{
 const {storage,store}=started(),before=snapshot(storage,prefix),get=storage.getItem.bind(storage),restore=store.restore.bind(store);let attempts=0,expectedAfter;
 store.restore=p=>{attempts++;const saved=restore(p);expectedAfter=snapshot(storage,prefix);let failed=false;storage.getItem=key=>{if(!failed&&key===prefix+'.head'){failed=true;throw Error('temporary')}return get(key)};return saved};
 const result=importRegionProfile(store,legacy(),options);assert.equal(result.code,'commit-unverified');assert.equal(attempts,1);
 assert.deepEqual(result.rawBackup.beforeImport,{...before,readErrors:[]});assert.deepEqual({head:result.rawBackup.head,slots:result.rawBackup.slots},expectedAfter);assert.deepEqual(result.rawBackup.readErrors,[]);
 assert.notEqual(result.rawBackup.head,result.rawBackup.beforeImport.head);assert.equal(JSON.parse(result.rawBackup.slots[Number(result.rawBackup.head)]).gold,legacy().gold);
});

test('pre-import rescue read failures are marked without exposing invalid host values',()=>{
 const {storage,store}=started(),get=storage.getItem.bind(storage),restore=store.restore.bind(store);let firstSlotRead=true;
 storage.getItem=key=>{if(firstSlotRead&&key===prefix+'.slot2'){firstSlotRead=false;return {secret:'not-a-storage-string'}}return get(key)};
 store.restore=p=>{const saved=restore(p);let failed=false;storage.getItem=key=>{if(!failed&&key===prefix+'.head'){failed=true;throw Error('temporary')}return get(key)};return saved};
 const result=importRegionProfile(store,legacy(),options);assert.equal(result.code,'commit-unverified');
 assert.deepEqual(result.rawBackup.beforeImport.readErrors,[{key:'.slot2',code:'invalid-value'}]);assert.equal(result.rawBackup.beforeImport.slots[2],null);assert.deepEqual(result.rawBackup.readErrors,[]);
 assert.equal(JSON.stringify(result.rawBackup).includes('not-a-storage-string'),false);
});

test('cloud restore forwards rescue evidence on its thrown Error without putting bytes in the message',()=>{
 const {storage,store,profile}=started(),get=storage.getItem.bind(storage),restore=store.restore.bind(store),before=snapshot(storage,prefix);let thrown;
 store.restore=p=>{const saved=restore(p);storage.getItem=key=>{if(key===prefix+'.head')throw Error('hidden-host-error');return get(key)};return saved};
 try{restoreWithBackup(store,profile,legacy())}catch(error){thrown=error}
 assert.equal(thrown?.code,'commit-unverified');assert.equal(store.blocked,true);assert.ok(thrown.rawBackup);assert.deepEqual(thrown.rawBackup.beforeImport,{...before,readErrors:[]});
 assert.equal(thrown.message,'本地提交未通过读回校验，请刷新确认，勿重复导入');assert.equal(JSON.stringify(thrown).includes('beforeImport'),false);assert.equal(String(thrown).includes('hidden-host-error'),false);
});

test('normalization changes in an existing supported region save are committed before returning',()=>{
 const {storage,profile}=started(),result=loadRegionProfile(storage,{...options,normalize:p=>({...normalizeProfile(p),loadout:[0]})});
 assert.equal(result.ok,true,result.message);assert.equal(result.profile.revision,profile.revision+1);assert.deepEqual(result.profile.loadout,[0]);assert.deepEqual(new SaveStore(storage,prefix).load(),result.profile);
});

test('empty-legacy migration retry does not pick up an old tab created after the first attempt',()=>{
 const storage=new Memory(),set=storage.setItem.bind(storage);
 storage.setItem=(key,value)=>{if(key.startsWith(prefix+'.slot'))throw Error('disk');set(key,value)};
 blocked(loadRegionProfile(storage,options),'save-failed');storage.setItem=set;seed(storage,legacyPrefix,{...legacy(),gold:99999});
 const result=loadRegionProfile(storage,options);assert.equal(result.ok,true,result.message);assert.equal(result.source,'fresh');assert.equal(result.profile.gold,fresh().gold);
});

test('an aliased legacy namespace is rejected before reading or writing any data',()=>{
 const storage=new Memory(),result=loadRegionProfile(storage,{...options,prefix:legacyPrefix});
 assert.equal(result.ok,false);assert.equal(result.code,'invalid-options');assert.equal(storage.reads.length,0);assert.equal(storage.writes.length,0);
});

test('startup without a real session never writes or exposes fresh, legacy or current gameplay',()=>{
 for(const kind of ['fresh','legacy','current']){
  const storage=new Memory();
  if(kind==='legacy')seed(storage,legacyPrefix,legacy());
  if(kind==='current')seed(storage,prefix,normalizeProfile(legacy()),{slot:2});
  const before=bytes(storage),writes=storage.writes.length,current=snapshot(storage,prefix);let normalized=false;
  const result=loadRegionProfile(storage,{...options,session:undefined,normalize:p=>{normalized=true;return normalizeProfile(p)}});
  blocked(result,'save-lock-unavailable');assert.equal(normalized,false);
  assert.equal(bytes(storage),before);assert.equal(storage.writes.length,writes);
  assert.deepEqual(result.rawBackup,{prefix,...current});
 }
});

test('unsupported or denied Web Locks never fall back to unlocked migration',async()=>{
 for(const locks of [null,{}, {request(){throw Error('denied')}}]){
  const {storage}=legacyMemory(),before=bytes(storage),writes=storage.writes.length;
  await assert.rejects(acquireSaveSession(prefix,{locks}),{code:'save-lock-unavailable'});
  blocked(loadRegionProfile(storage,{...options,session:undefined}),'save-lock-unavailable');
  assert.equal(bytes(storage),before);assert.equal(storage.writes.length,writes);
 }
});

test('busy writer lock cannot migrate and closing the owner permits a later safe startup',async()=>{
 const locks=new FakeLockManager(),session=await acquireSaveSession(prefix,{locks});
 const {storage,p}=legacyMemory(),before=bytes(storage),writes=storage.writes.length;
 try{
  await assert.rejects(acquireSaveSession(prefix,{locks}),{code:'save-lock-busy'});
  blocked(loadRegionProfile(storage,{...options,session:undefined}),'save-lock-unavailable');
  assert.equal(bytes(storage),before);assert.equal(storage.writes.length,writes);assert.equal(session.active,true);
 }finally{session.release()}
 await new Promise(resolve=>setImmediate(resolve));
 const next=await acquireSaveSession(prefix,{locks});
 try{
  const result=loadRegionProfile(storage,{...options,session:next});
  assert.equal(result.ok,true,result.message);assert.equal(result.profile.gold,p.gold);assert.equal(result.migrated,true);
 }finally{next.release()}
});

test('released, mismatched and forged sessions cannot create even a migration backup',async()=>{
 const released=await acquireSaveSession(prefix,{locks:new FakeLockManager()});released.release();
 const mismatched=await acquireSaveSession(prefix+'.other',{locks:new FakeLockManager()});
 const forged={prefix,active:true,assertActive(){}};
 try{
  for(const [session,code] of [[released,'save-session-released'],[mismatched,'save-lock-mismatch'],[forged,'save-lock-unavailable']]){
   const {storage}=legacyMemory(),before=bytes(storage),writes=storage.writes.length;
   const result=loadRegionProfile(storage,{...options,session});blocked(result,code);
   assert.equal(bytes(storage),before);assert.equal(storage.writes.length,writes);assert.equal(storage.getItem(prefix+'.migration-backup'),null);
  }
 }finally{mismatched.release()}
});

test('startup forwards the exact session to its injected store factory',()=>{
 const storage=new Memory();let calls=0;
 const result=loadRegionProfile(storage,{...options,createStore(s,p,settings){
  calls++;assert.equal(s,storage);assert.equal(p,prefix);assert.deepEqual(settings,{session:options.session});
  return new RealSaveStore(s,p,settings);
 }});
 assert.equal(calls,1);assert.equal(result.ok,true,result.message);assert.equal(result.store.session,options.session);
});

test('a lease released immediately before the migration backup prevents every write',async()=>{
 const session=await acquireSaveSession(prefix,{locks:new FakeLockManager()});
 const {storage}=legacyMemory(),before=bytes(storage),writes=storage.writes.length,get=storage.getItem.bind(storage);let backupReads=0;
 storage.getItem=key=>{if(key===prefix+'.migration-backup'&&++backupReads===2)session.release();return get(key)};
 try{
  const result=loadRegionProfile(storage,{...options,session});blocked(result,'save-session-released');
  assert.equal(bytes(storage),before);assert.equal(storage.writes.length,writes);assert.equal(result.rawBackup.prefix,legacyPrefix);
 }finally{session.release()}
});

test('an unchanged supported profile is not playable if normalization releases its session',async()=>{
 const session=await acquireSaveSession(prefix,{locks:new FakeLockManager()}),storage=new Memory();
 seed(storage,prefix,normalizeProfile(legacy()));const before=bytes(storage),writes=storage.writes.length;
 try{
  const result=loadRegionProfile(storage,{...options,session,normalize:p=>{session.release();return p}});
  blocked(result,'save-session-released');assert.equal(bytes(storage),before);assert.equal(storage.writes.length,writes);
 }finally{session.release()}
});

test('released import sessions retain the exact raw journal without attempting a commit',async()=>{
 const session=await acquireSaveSession(prefix,{locks:new FakeLockManager()}),storage=new Memory();
 const start=loadRegionProfile(storage,{...options,session});assert.equal(start.ok,true,start.message);
 session.release();const before=bytes(storage),writes=storage.writes.length,current=snapshot(storage,prefix);
 const result=importRegionProfile(start.store,legacy(),options);
 assert.equal(result.ok,false);assert.equal(result.code,'save-session-released');assert.equal(result.profile,undefined);
 assert.equal(bytes(storage),before);assert.equal(storage.writes.length,writes);
 assert.deepEqual(result.rawBackup.beforeImport,{...current,readErrors:[]});
 assert.deepEqual({head:result.rawBackup.head,slots:result.rawBackup.slots},current);
});

test('read-only legacy three-slot access requires no lease and leaves all original bytes intact',()=>{
 const {storage,p}=legacyMemory();storage.setItem(legacyPrefix+'.slot1',JSON.stringify({...p,revision:10}));storage.setItem(legacyPrefix+'.slot2','{broken');
 const before=bytes(storage),writes=storage.writes.length,reader=new RealSaveStore(storage,legacyPrefix);
 assert.deepEqual(reader.load(),p);assert.equal(bytes(storage),before);assert.equal(storage.writes.length,writes);
 assert.equal(reader.save(p),false);assert.equal(reader.restore(p),false);assert.equal(bytes(storage),before);
 assert.equal(storage.writes.length,writes);assert.deepEqual(JSON.parse(exportRegionProfile(p,{validate})),p);
});
