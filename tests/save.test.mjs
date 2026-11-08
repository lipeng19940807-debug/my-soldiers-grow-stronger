import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {defaultExpedition} from '../src/expedition.js';
import {normalizeProfile} from '../src/profile.js';
import {SaveStore as RealSaveStore,validate} from '../src/save.js';
import {acquireSaveSession} from '../src/save-session.js';
import {FakeLockManager,createTestSaveStore} from './helpers/save-session.mjs';
const SaveStore=await createTestSaveStore(['test']);

class Memory {
 map=new Map();
 getItem(key){return this.map.get(key)??null}
 setItem(key,value){this.map.set(key,String(value))}
}
const damaged=()=>{const m=new Memory();m.setItem('test.head','0');for(let i=0;i<3;i++)m.setItem('test.slot'+i,'broken '+i);return m};

test('journal round trips and retains at most three normal save slots',()=>{
 const memory=new Memory(),store=new SaveStore(memory,'test'),p=store.load();
 for(let i=0;i<30;i++){p.gold++;assert.ok(store.save(p));assert.deepEqual(new SaveStore(memory,'test').load(),p)}
 assert.equal(memory.map.size,4);
});

test('stale tabs cannot overwrite progress even when the head cycles to the same slot',()=>{
 const memory=new Memory(),writer=new SaveStore(memory,'test'),p=writer.load();assert.ok(writer.save(p));
 const stale=new SaveStore(memory,'test'),old=stale.load();
 for(let i=0;i<3;i++){p.gold+=10;assert.ok(writer.save(p))}
 assert.equal(memory.getItem('test.head'),stale.expected,'exercise the same-pointer ABA case');
 assert.equal(stale.save(old),false);assert.match(stale.status,/其他页面/);
 assert.equal(new SaveStore(memory,'test').load().gold,p.gold);
});

test('corrupt pointer recovers the newest valid backup without losing its protection',()=>{
 const memory=new Memory(),writer=new SaveStore(memory,'test'),p=writer.load();
 for(let i=0;i<3;i++){p.gold++;assert.ok(writer.save(p))}
 memory.setItem('test.head','broken');
 const reader=new SaveStore(memory,'test'),recovered=reader.load();
 assert.equal(recovered.gold,p.gold);assert.match(reader.status,/备份恢复/);
 assert.ok(reader.save(recovered));assert.deepEqual(new SaveStore(memory,'test').load(),recovered);
});

test('explicit restore preserves every damaged raw slot and commits a usable backup',()=>{
 const memory=damaged(),store=new SaveStore(memory,'test');store.load();
 assert.equal(store.blocked,true);assert.equal(store.save(fresh()),false);
 const original={head:memory.getItem('test.head'),slots:[0,1,2].map(i=>memory.getItem('test.slot'+i))};
 const backup=fresh();backup.gold=321;assert.ok(store.restore(backup));
 assert.equal(store.blocked,false);assert.deepEqual(JSON.parse(memory.getItem('test'+store.damagedBackupKey)),original);
 assert.deepEqual(new SaveStore(memory,'test').load(),backup);backup.gold++;assert.ok(store.save(backup));
});

test('invalid recovery data never clears protection or changes storage',()=>{
 const memory=damaged(),store=new SaveStore(memory,'test');store.load();const before=[...memory.map];
 assert.equal(store.restore({...fresh(),gold:-1}),false);assert.equal(store.blocked,true);
 assert.deepEqual([...memory.map],before);assert.equal(validate(fresh()),true);
});

test('a damaged backup write failure cannot overwrite the original slots',()=>{
 for(const mode of ['throw','silent']){
  const memory=damaged(),store=new SaveStore(memory,'test');store.load();const before=[...memory.map];
  memory.setItem=()=>{if(mode==='throw'){const e=Error('quota');e.name='QuotaExceededError';throw e}};
  assert.equal(store.restore(fresh()),false);assert.equal(store.blocked,true);assert.deepEqual([...memory.map],before);
 }
});

test('failed restore commits keep protection and never mutate the supplied backup',()=>{
 for(const mode of ['record','commit','silent']){
  const memory=damaged(),store=new SaveStore(memory,'test');store.load();const original=memory.setItem.bind(memory);
  memory.setItem=(key,value)=>{if(mode==='record'&&key.includes('.slot'))throw Error('record failure');if(mode==='commit'&&key.endsWith('.head'))throw Error('commit failure');if(mode==='silent'&&key.endsWith('.head'))return;original(key,value)};
  const p=fresh(),before=structuredClone(p);assert.equal(store.restore(p),false);assert.equal(store.blocked,true);assert.deepEqual(p,before);
  assert.deepEqual(JSON.parse(memory.getItem('test'+store.damagedBackupKey)),{head:'0',slots:['broken 0','broken 1','broken 2']});
 }
});

test('restore cannot bypass a newer tab commit',()=>{
 const memory=damaged(),old=new SaveStore(memory,'test');old.load();
 const writer=new SaveStore(memory,'test');writer.load();const p=fresh();p.gold=777;assert.ok(writer.restore(p));
 assert.equal(old.restore(fresh()),false);assert.match(old.status,/其他页面/);
 assert.equal(new SaveStore(memory,'test').load().gold,777);
});

test('normal imports use the same safe commit and preserve their last checkpoint on failure',()=>{
 const memory=new Memory(),store=new SaveStore(memory,'test'),original=store.load();assert.ok(store.save(original));
 const before=structuredClone(original),write=memory.setItem.bind(memory);
 memory.setItem=(key,value)=>{if(key.endsWith('.head'))throw Error('commit failure');write(key,value)};
 const imported={...fresh(),gold:900};assert.equal(store.restore(imported),false);
 assert.deepEqual(new SaveStore(memory,'test').load(),before);
});

test('importing an older backup keeps revision ordering through later pointer damage',()=>{
 const memory=new Memory(),store=new SaveStore(memory,'test'),current=store.load();current.revision=100;assert.ok(store.save(current));
 const oldBackup=fresh();oldBackup.gold=432;assert.ok(store.restore(oldBackup));assert.ok(oldBackup.revision>current.revision);
 memory.setItem('test.head','damaged');const recovered=new SaveStore(memory,'test').load();
 assert.equal(recovered.gold,432);assert.equal(recovered.revision,oldBackup.revision);
});

test('restoration keeps usable revision metadata from otherwise damaged records',()=>{
 const memory=damaged(),bad={...fresh(),revision:500,gold:-1};memory.setItem('test.slot2',JSON.stringify(bad));
 const store=new SaveStore(memory,'test');store.load();assert.equal(store.blocked,true);
 const oldBackup=fresh();assert.ok(store.restore(oldBackup));assert.equal(oldBackup.revision,501);
 assert.equal(new SaveStore(memory,'test').load().revision,501);
});

const invalidExpeditions=()=>[
 {...defaultExpedition(),version:999},
 {...defaultExpedition(),food:-1},
 {...defaultExpedition(),patrols:[null,null,null]},
 {...defaultExpedition(),pendingEncounter:{id:'corrupt',kind:'fort',seed:1,enemyCount:16,difficulty:1,army:[null]}},
];
test('invalid and future expedition records never crash startup or overwrite protected slots',()=>{
 for(const expedition of invalidExpeditions()){
  const memory=new Memory(),bad={...fresh(),revision:30,expedition};
  assert.equal(validate(bad),false);memory.setItem('test.head','0');memory.setItem('test.slot0',JSON.stringify(bad));
  const before=[...memory.map],store=new SaveStore(memory,'test'),loaded=store.load();
  assert.equal(store.blocked,true);assert.equal(loaded.expedition,undefined);assert.doesNotThrow(()=>normalizeProfile(loaded));
  assert.equal(store.save(normalizeProfile(loaded)),false);assert.deepEqual([...memory.map],before);
  assert.equal(store.restore(bad),false);assert.deepEqual([...memory.map],before);
 }
});
test('malformed expedition head recovers valid backup while leaving raw records untouched on load',()=>{
 for(const expedition of invalidExpeditions()){
  const memory=new Memory(),old={...fresh(),revision:12,gold:321,expedition:defaultExpedition()},bad={...fresh(),revision:13,expedition};
  memory.setItem('test.head','1');memory.setItem('test.slot0',JSON.stringify(old));memory.setItem('test.slot1',JSON.stringify(bad));
  const before=[...memory.map],store=new SaveStore(memory,'test'),loaded=store.load();
  assert.deepEqual(loaded,old);assert.equal(store.blocked,false);assert.equal(store.protectedKey,'.slot0');assert.match(store.status,/备份恢复/);assert.deepEqual([...memory.map],before);
  assert.doesNotThrow(()=>normalizeProfile(loaded));
 }
});
test('explicit restore archives unsupported expedition bytes before replacing and keeps old schema1 compatible',()=>{
 const memory=new Memory(),bad={...fresh(),revision:44,expedition:{...defaultExpedition(),version:999}};
 memory.setItem('test.head','0');memory.setItem('test.slot0',JSON.stringify(bad));const original={head:'0',slots:[memory.getItem('test.slot0'),null,null]};
 const store=new SaveStore(memory,'test');store.load();assert.equal(store.blocked,true);const backup=normalizeProfile(fresh());
 assert.ok(store.restore(backup));assert.deepEqual(JSON.parse(memory.getItem('test'+store.damagedBackupKey)),original);assert.equal(store.blocked,false);assert.equal(backup.revision,45);assert.deepEqual(new SaveStore(memory,'test').load(),backup);assert.equal(validate(fresh()),true);
});
test('saving invalid expedition rejects atomically before any journal writes',()=>{
 const memory=new Memory(),store=new SaveStore(memory,'test'),p=store.load();assert.ok(store.save(p));
 for(const expedition of invalidExpeditions()){const before=[...memory.map],candidate={...p,expedition},unchanged=structuredClone(candidate);assert.equal(store.save(candidate),false);assert.deepEqual([...memory.map],before);assert.deepEqual(candidate,unchanged)}
});

// These tests model Web Locks and interleaving at every storage boundary.
// Real browser lock/lifecycle behavior still requires separate browser QA;
// this model does not give localStorage a fictional compare-and-swap.
test('save sessions distinguish unavailable locking, busy namespace, and released ownership',async()=>{
 for(const locks of [null,{}, {request(){throw Error('denied')}}, {request(){return Promise.reject(Error('denied'))}}]){
  await assert.rejects(acquireSaveSession('locks-test',{locks}),{code:'save-lock-unavailable'});
 }
 const locks=new FakeLockManager(),session=await acquireSaveSession('locks-test',{locks});
 assert.equal(session.active,true);assert.equal(Object.isFrozen(session),true);
 await assert.rejects(acquireSaveSession('locks-test',{locks}),{code:'save-lock-busy'});
 const independent=await acquireSaveSession('other-namespace',{locks});assert.equal(independent.active,true);
 session.release();assert.equal(session.active,false);session.release();
 assert.throws(()=>session.assertActive(),{code:'save-session-released'});
 // Web Locks hands off only when the callback promise has settled.
 await Promise.resolve();
 const successor=await acquireSaveSession('locks-test',{locks});assert.equal(successor.active,true);
 assert.throws(()=>session.assertActive(),{code:'save-session-released'});
 successor.release();independent.release();
});

test('missing, forged, mismatched and released leases are read-only with no journal or archive writes',async()=>{
 const locks=new FakeLockManager(),session=await acquireSaveSession('different',{locks});
 const closed=await acquireSaveSession('test',{locks});closed.release();
 for(const lease of [undefined,{active:true,prefix:'test',assertActive(){}},session,closed]){
  const memory=damaged(),before=[...memory.map],store=new RealSaveStore(memory,'test',{session:lease});
  store.load();const input=fresh(),original=structuredClone(input);
  assert.equal(store.save(input),false);assert.equal(store.restore(input),false);
  assert.throws(()=>store.assertWritable());assert.deepEqual([...memory.map],before);assert.deepEqual(input,original);
 }
 session.release();
});

class TracedMemory extends Memory {
 trace=[];hook=null;
 getItem(key){
  this.trace.push(['get',key]);this.hook?.('before','get',key);
  const value=super.getItem(key);this.hook?.('after','get',key);return value;
 }
 setItem(key,value){
  this.trace.push(['set',key]);this.hook?.('before','set',key,value);
  super.setItem(key,value);this.hook?.('after','set',key,value);
 }
}
async function lockedFixture({corrupt=false}={}){
 const locks=new FakeLockManager(),session=await acquireSaveSession('test',{locks}),memory=new TracedMemory();
 if(corrupt){memory.setItem('test.head','0');for(let i=0;i<3;i++)memory.setItem('test.slot'+i,'broken '+i)}
 const store=new RealSaveStore(memory,'test',{session}),profile=store.load();
 if(!corrupt)for(let i=0;i<3;i++){profile.gold+=10;assert.ok(store.save(profile))}
 return {locks,session,memory,store,profile};
}

test('every storage boundary rejects interleaved writers through stage, head commit and finalization',async()=>{
 const baseline=await lockedFixture();baseline.memory.trace=[];assert.ok(baseline.store.save(baseline.profile));
 const operations=baseline.memory.trace.length;baseline.session.release();
 for(const when of ['before','after'])for(let boundary=0;boundary<operations;boundary++){
  const {locks,session,memory,store,profile}=await lockedFixture();
  const contender=new RealSaveStore(memory,'test',{session}),other=contender.load();other.gold+=1000;
  const input=structuredClone(other);let count=0,fired=false,acquisition;
  memory.hook=(phase)=>{
   if(phase!==when||count++!==boundary||fired)return;fired=true;
   const unchanged=[...memory.map];
   acquisition=assert.rejects(acquireSaveSession('test',{locks}),{code:'save-lock-busy'});
   assert.equal(contender.save(other),false);assert.equal(contender.save(other),false);
   assert.equal(contender.restore(other),false);assert.throws(()=>contender.assertWritable(),{code:'save-operation-busy'});
   assert.deepEqual(other,input);assert.deepEqual([...memory.map],unchanged);
  };
  profile.gold+=9;assert.equal(store.save(profile),true,`${when} storage boundary ${boundary}`);
  memory.hook=null;assert.equal(fired,true);await acquisition;
  assert.deepEqual(new RealSaveStore(memory,'test').load(),profile);assert.equal(memory.map.size,4);
  session.release();
 }
});

test('release at stage, head or finalization invalidates immediately but cannot admit a writer mid-commit',async()=>{
 for(const stage of ['stage','head','finalize'])for(const phase of ['before','after']){
  const {locks,session,memory,store,profile}=await lockedFixture();let fired=false,acquisition;
  memory.hook=(when,kind,key,value)=>{
   if(kind!=='set'||when!==phase||fired)return;
   const matches=stage==='head'?key==='test.head':key.startsWith('test.slot')&&Boolean(JSON.parse(value)._pendingCommit)===(stage==='stage');
   if(!matches)return;fired=true;
   session.release();assert.equal(session.active,false);assert.throws(()=>store.assertWritable(),{code:'save-session-released'});
   acquisition=assert.rejects(acquireSaveSession('test',{locks}),{code:'save-lock-busy'});
  };
  profile.gold+=9;assert.equal(store.save(profile),true);memory.hook=null;assert.equal(fired,true);await acquisition;
  const successorSession=await acquireSaveSession('test',{locks});
  const successor=new RealSaveStore(memory,'test',{session:successorSession}),latest=successor.load();
  latest.gold+=1000;assert.ok(successor.save(latest));latest.gold+=2000;assert.ok(successor.save(latest));
  const bytes=[...memory.map];assert.equal(store.save(profile),false);assert.equal(store.restore(profile),false);
  assert.deepEqual([...memory.map],bytes);assert.deepEqual(new RealSaveStore(memory,'test').load(),latest);
  successorSession.release();
 }
});

test('damaged-save archival and restore share the same uninterrupted writer session',async()=>{
 const {locks,session,memory,store}=await lockedFixture({corrupt:true});
 const originals={head:'0',slots:['broken 0','broken 1','broken 2']};let fired=false,acquisition;
 memory.hook=(when,kind,key)=>{
  if(fired||when!=='after'||kind!=='set'||!key.includes('.damaged.'))return;fired=true;
  acquisition=assert.rejects(acquireSaveSession('test',{locks}),{code:'save-lock-busy'});
  const competitor=new RealSaveStore(memory,'test',{session}),p=competitor.load();
  assert.equal(competitor.restore(p),false);assert.match(competitor.status,/其他存档操作/);
  session.release();assert.equal(session.active,false);
 };
 const input=fresh();input.gold=654;assert.equal(store.restore(input),true);memory.hook=null;await acquisition;
 assert.equal(fired,true);assert.deepEqual(JSON.parse(memory.getItem('test'+store.damagedBackupKey)),originals);
 assert.deepEqual(new RealSaveStore(memory,'test').load(),input);assert.equal(store.save(input),false);
});

test('writer session preserves bounded quota over 30 saves and genuine quota failure keeps the last commit',()=>{
 const memory=new Memory(),store=new SaveStore(memory,'test'),p=store.load();p.gold=10000;
 for(let i=0;i<3;i++)assert.ok(store.save(p));
 const usage=entries=>[...entries].reduce((sum,[key,value])=>sum+2*(key.length+value.length),0);
 const limit=usage(memory.map)+256;let peak=usage(memory.map);const write=memory.setItem.bind(memory);
 memory.setItem=(key,value)=>{
  const next=new Map(memory.map);next.set(key,String(value));const size=usage(next);
  if(size>limit)throw Object.assign(Error('quota'),{name:'QuotaExceededError'});
  peak=Math.max(peak,size);write(key,value);
 };
 for(let i=0;i<30;i++){p.gold++;assert.ok(store.save(p),store.status);assert.deepEqual(new RealSaveStore(memory,'test').load(),p)}
 assert.equal(memory.map.size,4);assert.ok(peak<=limit);
 const before=[...memory.map],prior=structuredClone(p),large={...p,lastBattle:'x'.repeat(limit)};
 const original=structuredClone(large);assert.equal(store.save(large),false);assert.match(store.status,/配额/);
 assert.deepEqual([...memory.map],before);assert.deepEqual(large,original);assert.deepEqual(new RealSaveStore(memory,'test').load(),prior);
});

test('rejected lock-manager lifetime invalidates an already granted session',async()=>{
 let rejectLifetime;
 const locks={request(_name,_options,callback){callback({name:'test'});return new Promise((_resolve,reject)=>{rejectLifetime=reject})}};
 const session=await acquireSaveSession('test',{locks}),memory=new Memory(),store=new RealSaveStore(memory,'test',{session});
 const p=store.load();assert.ok(store.save(p));const before=[...memory.map];
 rejectLifetime(Error('lock service disconnected'));await Promise.resolve();
 assert.equal(session.active,false);assert.equal(store.save(p),false);assert.equal(store.restore(p),false);assert.deepEqual([...memory.map],before);
});

test('unresponsive lock manager times out and a late grant cannot revive the session',async()=>{
 let grant;
 const locks={request(_name,_options,callback){grant=callback;return new Promise(()=>{})}};
 await assert.rejects(acquireSaveSession('test',{locks,timeoutMs:5}),{code:'save-lock-timeout'});
 assert.equal(grant({name:'late'}),undefined,'late callback does not retain the lock with an unresolved promise');
 await assert.rejects(acquireSaveSession('test',{locks:{request(){return Promise.resolve()}}}),{code:'save-lock-unavailable'});
});

test('a malformed manager throwing after a grant cannot leave a writable capability',async()=>{
 const session=await acquireSaveSession('test',{locks:{request(_name,_options,callback){callback({name:'test'});throw Error('after grant')}}});
 assert.equal(session.active,false);const memory=new Memory(),store=new RealSaveStore(memory,'test',{session});
 assert.equal(store.save(fresh()),false);assert.equal(memory.map.size,0);
});
