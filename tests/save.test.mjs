import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {defaultExpedition} from '../src/expedition.js';
import {normalizeProfile} from '../src/profile.js';
import {SaveStore,validate} from '../src/save.js';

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
