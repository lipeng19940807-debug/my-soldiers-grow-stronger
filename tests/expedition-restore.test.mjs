import test from 'node:test';
import assert from 'node:assert/strict';
import {SaveStore as RealSaveStore} from '../src/save.js';
import {acquireSaveSession} from '../src/save-session.js';
import {FakeLockManager,createTestSaveStore} from './helpers/save-session.mjs';
import {restoreWithBackup,readRestoreBackup} from '../src/expedition-restore.js';
const SaveStore=await createTestSaveStore(['test']);
class Memory {map=new Map();getItem(k){return this.map.get(k)??null}setItem(k,v){this.map.set(k,String(v))}}
function fixture(){const m=new Memory(),s=new SaveStore(m,'test'),p=s.load();p.gold=777;s.save(p);return {m,s,p}}
test('cloud restore verifies a separate old snapshot before replacing progress',()=>{const {m,s,p}=fixture(),cloud=structuredClone(p);cloud.gold=10;const next=restoreWithBackup(s,p,cloud);assert.equal(next.gold,10);assert.deepEqual(readRestoreBackup(s),p);assert.equal(new SaveStore(m,'test').load().gold,10);assert.equal(p.gold,777)});
test('failed and silently ignored backup writes never change the local head',()=>{for(const silent of [false,true]){const {m,s,p}=fixture(),before=JSON.stringify([...m.map]);const original=m.setItem.bind(m);m.setItem=(k,v)=>{if(k.endsWith('.before-cloud-restore')){if(silent)return;throw Error('quota')}original(k,v)};assert.throws(()=>restoreWithBackup(s,p,{...p,gold:0}));assert.equal(JSON.stringify([...m.map]),before);assert.equal(new SaveStore(m,'test').load().gold,777)}});
test('stale tabs and invalid cloud records cannot replace progress or backups',()=>{const {m,s,p}=fixture(),second=new SaveStore(m,'test'),other=second.load();other.gold=999;second.save(other);assert.throws(()=>restoreWithBackup(s,p,p),/其他页面/);assert.equal(readRestoreBackup(s),null);assert.equal(new SaveStore(m,'test').load().gold,999);assert.throws(()=>restoreWithBackup(second,other,{bad:true}),/格式/)});
test('failed restore retains both current journal and verified rescue backup',()=>{const {m,s,p}=fixture(),set=m.setItem.bind(m);m.setItem=(k,v)=>{if(k.includes('.slot'))throw Error('quota');set(k,v)};assert.throws(()=>restoreWithBackup(s,p,{...p,gold:0}));assert.equal(readRestoreBackup(s).gold,777);assert.equal(new SaveStore(m,'test').load().gold,777)});

test('missing, forged, mismatched or released sessions cannot write a restore backup',async()=>{
 const released=await acquireSaveSession('test',{locks:new FakeLockManager()});released.release();
 const mismatch=await acquireSaveSession('other',{locks:new FakeLockManager()});
 try{
  for(const [session,code] of [[undefined,'save-lock-unavailable'],[{prefix:'test',active:true,assertActive(){}},'save-lock-unavailable'],[mismatch,'save-lock-mismatch'],[released,'save-session-released']]){
   const {m,p}=fixture(),s=new RealSaveStore(m,'test',{session});s.load();
   const before=JSON.stringify([...m.map]);let writes=0;const set=m.setItem.bind(m);m.setItem=(k,v)=>{writes++;set(k,v)};
   assert.throws(()=>restoreWithBackup(s,p,{...p,gold:1}),{code});
   assert.equal(writes,0);assert.equal(JSON.stringify([...m.map]),before);assert.equal(readRestoreBackup(s),null);
  }
 }finally{mismatch.release()}
});

test('a busy Web Lock leaves both the journal and any existing restore backup unchanged',async()=>{
 const locks=new FakeLockManager(),session=await acquireSaveSession('test',{locks});
 try{
  const {m,p}=fixture();m.setItem('test.before-cloud-restore',JSON.stringify({...p,gold:400}));
  const before=JSON.stringify([...m.map]),s=new RealSaveStore(m,'test');s.load();
  await assert.rejects(acquireSaveSession('test',{locks}),{code:'save-lock-busy'});
  assert.throws(()=>restoreWithBackup(s,p,{...p,gold:10}),{code:'save-lock-unavailable'});
  assert.equal(JSON.stringify([...m.map]),before);assert.equal(readRestoreBackup(s).gold,400);
 }finally{session.release()}
});

test('a lease released during stale-check reads is rejected before writing the restore backup',async()=>{
 const session=await acquireSaveSession('test',{locks:new FakeLockManager()}),{m,p}=fixture();
 const s=new RealSaveStore(m,'test',{session});s.load();const before=JSON.stringify([...m.map]),get=m.getItem.bind(m);
 m.getItem=k=>{if(k==='test.head')session.release();return get(k)};
 try{
  assert.throws(()=>restoreWithBackup(s,p,{...p,gold:10}),{code:'save-session-released'});
  assert.equal(JSON.stringify([...m.map]),before);assert.equal(readRestoreBackup(s),null);
 }finally{session.release()}
});

test('reentrant cloud restore during a journal write cannot overwrite its rescue backup',()=>{
 const {m,s,p}=fixture();m.setItem('test.before-cloud-restore',JSON.stringify({...p,gold:321}));
 const savedBackup=m.getItem('test.before-cloud-restore'),set=m.setItem.bind(m);let nestedError,nested=false;
 m.setItem=(k,v)=>{
  if(!nested&&k.includes('.slot')){
   nested=true;
   try{restoreWithBackup(s,p,{...p,gold:0})}catch(error){nestedError=error}
  }
  set(k,v);
 };
 const next={...p,gold:900};assert.equal(s.save(next),true);assert.equal(nestedError?.code,'save-operation-busy');
 assert.equal(m.getItem('test.before-cloud-restore'),savedBackup);assert.equal(new SaveStore(m,'test').load().gold,900);
});
