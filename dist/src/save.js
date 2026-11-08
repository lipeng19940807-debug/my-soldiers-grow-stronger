import {assertSaveSession,runSaveOperation} from './save-session.js';
import {validateExpedition} from './expedition.js';
import {validateTree} from './tree-progression.js';
import {fresh} from './game.js';
export function validate(p){try{const n=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;return p&&validateTree(p.tree)&&validateExpedition(p.expedition)&&p.schema===1&&n(p.revision,1e9)&&n(p.gold,1e9)&&n(p.xp,1e9)&&(p.materials===undefined||n(p.materials,1e9))&&(p.spirit===undefined||n(p.spirit,1e9))&&Array.isArray(p.upgrades)&&p.upgrades.length>=3&&p.upgrades.length<=5&&p.upgrades.every(v=>n(v,10))&&(p.branch===undefined||['none','cultivation','technology','fusion'].includes(p.branch))&&n(p.tech,10)&&Array.isArray(p.wins)&&p.wins.length===10&&p.wins.every(v=>n(v,1e9))&&Array.isArray(p.cleared)&&p.cleared.length<=10&&p.cleared.every((v,i)=>v===i+1)&&p.items&&['medkit','crate'].every(k=>n(p.items[k],1e6))&&(p.lastBattle===null||typeof p.lastBattle==='string')}catch{return false}}
function parseSave(raw){try{return JSON.parse(raw)}catch{return null}}
export class SaveStore {
 constructor(storage,prefix='dadao.save',{session}={}) {
  this.storage=storage;this.prefix=prefix;this.session=session;this.expected=null;this.expectedRaw=null;
  this.status='本地存档';this.protectedKey=null;this.blocked=false;
 }
 read(k){try{return this.storage.getItem(this.prefix+k)}catch{return null}}
 load() {
  const pointer=this.read('.head'),raw=this.read('.slot'+pointer),p=parseSave(raw);
  this.expected=pointer;this.expectedRaw=raw;this.blocked=false;this.protectedKey=null;
  if(validate(p)){
   delete p._pendingCommit;
   this.status='已保存 · 设备本地';this.protectedKey='.slot'+pointer;return p;
  }
  const records=[0,1,2].map(i=>{const raw=this.read('.slot'+i);return {i,raw,p:parseSave(raw)}});
  const found=records.filter(x=>validate(x.p)&&x.p._pendingCommit!==true).sort((a,b)=>b.p.revision-a.p.revision);
  if(found.length){this.protectedKey='.slot'+found[0].i;this.status='已从备份恢复';return found[0].p}
  if(records.some(x=>x.raw&&!(validate(x.p)&&x.p._pendingCommit===true))){
   this.status='存档损坏：保留原件，请导入备份';this.blocked=true;
  }
  return fresh();
 }
 assertWritable(){assertSaveSession(this.session,this.prefix)}
 assertCurrent() {
  // Slot numbers rotate. Comparing the pointer alone misses a stale tab once
  // a later commit returns to the same slot (the ABA problem).
  if(this.read('.head')!==this.expected||this.read('.slot'+this.expected)!==this.expectedRaw)
   throw Error('其他页面已更新进度，请导出当前进度后刷新');
 }
 fail(error) {
  this.status=error.name==='QuotaExceededError'?'网页存储配额不足，请导出进度':
   error.name==='SecurityError'?'浏览器不允许保存，请导出进度':error.message;
  return false;
 }
 save(p) {
  try{return runSaveOperation(this.session,this.prefix,()=>this.#write(p))}catch(error){return this.fail(error)}
 }
 #write(p) {
  if(this.blocked){this.status='原存档损坏，需先恢复备份';return false}
  try {
   this.assertCurrent();
   const candidates=[0,1,2].filter(i=>'.slot'+i!==this.protectedKey&&String(i)!==this.expected);
   const slot=candidates.find(i=>this.read('.slot'+i)===null)??candidates[0];
   const next=structuredClone(p);next.revision++;next.updated=Date.now();delete next._pendingCommit;
   if(!validate(next))throw Error('存档校验失败');
   const raw=JSON.stringify(next);
   const key='.slot'+slot, staged=JSON.stringify({...next,_pendingCommit:true});
   this.storage.setItem(this.prefix+key,staged);
   if(this.read(key)!==staged)throw Error('存档未写入');
   this.assertCurrent();
   this.storage.setItem(this.prefix+'.head',String(slot));
   if(this.read('.head')!==String(slot)||this.read(key)!==staged)throw Error('提交未成功');
   // The head now makes this record authoritative. Finalize the slot for
   // fallback scanning, leaving the head-readable record if storage refuses.
   try{this.storage.setItem(this.prefix+key,raw)}catch{}
   this.expected=String(slot);this.expectedRaw=this.read(key)===raw?raw:staged;this.protectedKey=key;
   delete p._pendingCommit;Object.assign(p,next);
   this.status='已保存 · 设备本地';return true;
  }catch(error){return this.fail(error)}
 }
 // Call only after the player explicitly confirms importing a valid backup.
 // A damaged save is preserved byte-for-byte before unblocking writes. Failed
 // backup, record or commit writes leave recovery protection enabled.
 restore(p) {
  try{return runSaveOperation(this.session,this.prefix,()=>this.#restoreLocked(p))}catch(error){return this.fail(error)}
 }
 #restoreLocked(p) {
  if(!validate(p)){this.status='存档格式无效';return false}
  const wasBlocked=this.blocked;
  try {
   this.assertCurrent();
   const slots=[0,1,2].map(i=>this.read('.slot'+i)),next=structuredClone(p);
   // Imported backups may be older than this device's journal. Keep revision
   // ordering monotonic so fallback recovery still chooses the imported save.
   // Even a damaged record may retain trustworthy, bounded revision metadata.
   for(const raw of slots){let prior;try{prior=JSON.parse(raw)}catch{}
    if(prior?.schema===1&&Number.isSafeInteger(prior.revision)&&prior.revision>=0&&prior.revision<=1e9)
     next.revision=Math.max(next.revision,prior.revision);
   }
   const commit=()=>{if(!this.#write(next))return false;Object.assign(p,next);return true};
   if(!wasBlocked)return commit();
   const snapshot=JSON.stringify({head:this.read('.head'),slots});
   const stem='.damaged.'+Date.now();let key=stem,n=0;
   while(this.read(key)!==null)key=stem+'.'+(++n);
   this.storage.setItem(this.prefix+key,snapshot);
   if(this.read(key)!==snapshot)throw Error('损坏存档备份未写入，未覆盖原件');
   this.damagedBackupKey=key;this.blocked=false;
   if(commit())return true;
   this.blocked=true;return false;
  }catch(error){this.blocked=wasBlocked;return this.fail(error)}
 }

}
export async function mirror(p){return new Promise((resolve,reject)=>{const r=indexedDB.open('dadao.backups',1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots',{keyPath:'revision'});r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,t=db.transaction('snapshots','readwrite'),s=t.objectStore('snapshots');s.put(structuredClone(p));const keys=s.getAllKeys();keys.onsuccess=()=>keys.result.sort((a,b)=>b-a).slice(3).forEach(k=>s.delete(k));t.oncomplete=()=>{db.close();resolve()};t.onerror=()=>{db.close();reject(t.error)}}})}
export async function backups(){return new Promise((resolve,reject)=>{const r=indexedDB.open('dadao.backups',1);r.onupgradeneeded=()=>r.result.createObjectStore('snapshots',{keyPath:'revision'});r.onerror=()=>reject(r.error);r.onsuccess=()=>{let db=r.result,q=db.transaction('snapshots').objectStore('snapshots').getAll();q.onsuccess=()=>{db.close();resolve(q.result.filter(validate).sort((a,b)=>b.revision-a.revision))};q.onerror=()=>reject(q.error)}})}
