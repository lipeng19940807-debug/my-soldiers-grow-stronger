import {SaveStore} from './save.js';
import {fresh} from './game.js';

export const REGION_SAVE_PREFIX='dadao.regions.save';
export const LEGACY_SAVE_PREFIX='dadao.save';
const BACKUP_SUFFIX='.migration-backup';
const BACKUP_FORMAT='dadao.regions.migration-backup';
const clone=value=>structuredClone(value);
const parse=raw=>{try{return JSON.parse(raw)}catch{return null}};
const fail=(code,message)=>Object.assign(new Error(message),{code});
const present=snapshot=>snapshot.head!==null||snapshot.slots.some(raw=>raw!==null);
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const profileCopy=p=>{const copy=clone(p);delete copy._pendingCommit;return copy};

// Read Storage directly: SaveStore.read intentionally hides read failures, but
// an unreadable namespace must never be mistaken for an empty, fresh profile.
function read(storage,key){
 const value=storage.getItem(key);
 if(value!==null&&typeof value!=='string')throw fail('storage-unavailable','无法可靠读取本地存档，未创建新进度');
 return value;
}
function journal(storage,prefix){return {head:read(storage,prefix+'.head'),slots:[0,1,2].map(i=>read(storage,prefix+'.slot'+i))}}
// Rescue capture must not abort after the first unreadable key. Only this
// game's four journal keys are read, never Storage enumeration or host errors.
// A null with a readErrors entry means unreadable, not a confirmed empty key.
function rescueJournal(storage,prefix){
 const readErrors=[];
 const capture=suffix=>{
  try{
   const value=storage.getItem(prefix+suffix);
   if(value===null||typeof value==='string')return value;
   readErrors.push({key:suffix,code:'invalid-value'});
  }catch{readErrors.push({key:suffix,code:'read-failed'})}
  return null;
 };
 const head=capture('.head'),slots=[0,1,2].map(i=>capture('.slot'+i));
 return {head,slots,readErrors};
}
function unchanged(storage,prefix,snapshot){
 if(!equal(journal(storage,prefix),snapshot))throw fail('concurrent-change','其他页面已更新进度，请刷新后重试');
}
function unsupported(profile){
 if(!profile||typeof profile!=='object')return false;
 if(profile.schema!==undefined&&profile.schema!==1)return true;
 const version=profile.expedition?.version;
 return version!==undefined&&version!==1&&version!==2;
}
function supportedJournal(snapshot){
 // Even a non-head future slot may be an interrupted newer-version commit.
 // Do not silently resurrect an older v1/v2 slot and overwrite its history.
 if(snapshot.slots.some(raw=>unsupported(parse(raw))))throw fail('unsupported-version','存档来自不支持的版本，已保留原件；请使用对应版本或明确导入备份');
}
function accepted(profile,validate){try{return validate(profile)===true}catch{return false}}
function committed(snapshot){return /^[012]$/.test(snapshot.head??'')?parse(snapshot.slots[Number(snapshot.head)]):null}
function legacyProfile(snapshot,validate){
 const head=committed(snapshot);
 if(accepted(head,validate))return {profile:profileCopy(head),recovered:false};
 const records=snapshot.slots.map(parse).filter(p=>accepted(p,validate)&&p._pendingCommit!==true).sort((a,b)=>b.revision-a.revision);
 if(records.length)return {profile:profileCopy(records[0]),recovered:true};
 throw fail('invalid-legacy','旧存档损坏或没有已提交进度，已保留原件；请导出原档并导入有效备份');
}
function optionsChecked(options){
 if(typeof options.normalize!=='function'||typeof options.validate!=='function')throw fail('invalid-options','必须提供存档迁移和校验方法');
}
function normalized(profile,{normalize,validate}){
 if(unsupported(profile))throw fail('unsupported-version','存档版本不支持，未改变本地进度');
 let candidate;
 try{candidate=normalize(profileCopy(profile))}catch{throw fail('normalization-failed','存档迁移失败，已保留原件')}
 if(unsupported(candidate)||!accepted(candidate,validate))throw fail('invalid-normalized','迁移后的存档校验失败，未进入游戏');
 return profileCopy(candidate);
}
function verifiedCommit(store,candidate,validate,method='save'){
 store.assertWritable();
 if(!store[method](candidate))throw fail('save-failed',store.status||'本地存档未提交，未进入游戏');
 try{
  const snapshot=journal(store.storage,store.prefix),saved=committed(snapshot);
  if(!accepted(saved,validate)||!equal(profileCopy(saved),candidate))throw Error('readback mismatch');
 }catch{throw fail('commit-unverified','本地提交未通过读回校验，请刷新确认，勿重复导入')}
}
function readBackup(raw,legacyPrefix){
 const backup=parse(raw);
 if(!backup||backup.format!==BACKUP_FORMAT||backup.version!==1||backup.legacyPrefix!==legacyPrefix||
  !(backup.head===null||typeof backup.head==='string')||!Array.isArray(backup.slots)||backup.slots.length!==3||
  !backup.slots.every(value=>value===null||typeof value==='string'))throw fail('invalid-migration-backup','首次迁移备份损坏或来源不符，已保留原件；未重新读取旧档');
 return {head:backup.head,slots:[...backup.slots]};
}
function resultFailure(error,store,rawBackup){
 const problem=error?.code?error:fail('storage-unavailable',error?.name==='QuotaExceededError'?'网页存储配额不足，未进入游戏':error?.name==='SecurityError'?'浏览器不允许读取或保存进度，未进入游戏':'本地存档操作失败，已保留原件');
 if(store){store.blocked=true;store.status=problem.message;}
 // Callers such as cloud restore may throw only error. Keep rescue data
 // accessible there without adding profile bytes to display/logging text.
 if(rawBackup!==undefined)Object.defineProperty(problem,'rawBackup',{value:rawBackup,enumerable:false,configurable:true});
 return {ok:false,code:problem.code,error:problem,message:problem.message,store,rawBackup};
}

/**
 * Safe startup boundary. The caller must not enter gameplay unless ok is true.
 * normalize is injected and receives only a copy; validate accepts supported
 * complete profiles, while validateLegacy may restrict old-namespace input.
 * session must be an active exclusive lease for prefix, including read-only
 * startup, so a second tab never receives a playable profile it cannot save.
 * createStore(storage, prefix, {session}) defaults to the real SaveStore.
 * No global localStorage is read. Failures never return a fresh/playable profile.
 * rawBackup on failure contains exact head/slot strings for an export-only UI.
 */
export function loadRegionProfile(storage,options={}){
 const {prefix=REGION_SAVE_PREFIX,legacyPrefix=LEGACY_SAVE_PREFIX,session,createStore=(s,p,o)=>new SaveStore(s,p,o)}=options;
 let store,rawBackup;
 try{
  optionsChecked(options);
  if(typeof prefix!=='string'||!prefix||typeof legacyPrefix!=='string'||!legacyPrefix||prefix===legacyPrefix)throw fail('invalid-options','新旧存档必须使用不同命名空间');
  const initial=journal(storage,prefix);
  rawBackup={prefix,...initial};
  store=createStore(storage,prefix,{session});
  store.assertWritable();
  // Prime SaveStore's stale-tab checks, but never expose its permissive fallback.
  const loaded=store.load();unchanged(storage,prefix,initial);
  if(present(initial)){
   supportedJournal(initial);
   const current=committed(initial);
   if(!accepted(current,options.validate))throw fail('invalid-current','区域存档没有有效提交，已保留全部原件；不会自动回退旧档，请明确导入备份');
   if(store.blocked||!equal(profileCopy(loaded),profileCopy(current)))throw fail('invalid-current','区域存档未被存储器完整读取，已保留原件；请明确导入备份');
   const candidate=normalized(current,options);
   unchanged(storage,prefix,initial);
   if(!equal(profileCopy(current),candidate))verifiedCommit(store,candidate,options.validate);
   store.assertWritable();
   return {ok:true,profile:candidate,store,migrated:false,source:'regions',recovered:false};
  }

  const backupKey=prefix+BACKUP_SUFFIX;
  let backupRaw=read(storage,backupKey),source;
  if(backupRaw!==null){rawBackup={prefix,...initial,migrationBackup:backupRaw};source=readBackup(backupRaw,legacyPrefix);}
  else source=journal(storage,legacyPrefix);
  rawBackup={prefix:legacyPrefix,...source};
  supportedJournal(source);
  const isLegacy=present(source);
  // A v2 record accidentally placed in the v1 namespace is not a blank save.
  if(source.slots.some(raw=>parse(raw)?.expedition?.version===2))throw fail('unsupported-legacy-version','旧命名空间含区域版存档，未自动迁移或合并；请明确导入该备份');
  const validateLegacy=options.validateLegacy??options.validate;
  const selected=isLegacy?legacyProfile(source,validateLegacy):{profile:fresh(),recovered:false};

  if(backupRaw===null){
   unchanged(storage,legacyPrefix,source);unchanged(storage,prefix,initial);
   backupRaw=JSON.stringify({format:BACKUP_FORMAT,version:1,legacyPrefix,...source});
   // A previous attempt's verified bytes are immutable, including an empty
   // legacy snapshot. Later old-tab writes are never automatically re-imported.
   if(read(storage,backupKey)!==null)throw fail('concurrent-change','其他页面已开始迁移，请刷新后重试');
   store.assertWritable();
   try{storage.setItem(backupKey,backupRaw)}catch{throw fail('backup-write-failed','旧存档原始备份未写入，未迁移或进入游戏')}
   if(read(storage,backupKey)!==backupRaw)throw fail('backup-write-failed','旧存档原始备份读回不一致，未迁移或进入游戏');
  }
  const candidate=normalized(selected.profile,options);
  unchanged(storage,prefix,initial);
  if(read(storage,backupKey)!==backupRaw)throw fail('backup-changed','迁移备份已变化，未提交新进度');
  verifiedCommit(store,candidate,options.validate);
  return {ok:true,profile:candidate,store,migrated:isLegacy,source:isLegacy?'legacy':'fresh',recovered:selected.recovered,backupKey};
 }catch(error){return resultFailure(error,store,rawBackup)}
}

/** Explicitly confirmed import only. Replace the supplied profile, never merge
 * balances/army/regions. v1 plain JSON, v2 plain JSON and snapshot-v1 envelopes
 * are supported; unknown versions and invalid input are rejected pre-normalize.
 * The input object is never mutated, even when SaveStore advances its revision.
 * Failed commit attempts include rawBackup (also error.rawBackup): beforeImport
 * and the current head/slots, with per-key readErrors instead of guessed bytes.
 */
export function importRegionProfile(store,serialized,options={}){
 let beforeImport;
 try{
  optionsChecked(options);
  let incoming;
  try{incoming=typeof serialized==='string'?JSON.parse(serialized):clone(serialized)}catch{throw fail('invalid-import','导入内容不是有效 JSON，未改变本地进度')}
  if(incoming?.format!==undefined){
   if(incoming.format!=='soldiers.snapshot'||incoming.version!==1)throw fail('unsupported-version','导入文件格式或版本不支持，未改变本地进度');
   incoming=incoming.profile;
  }
  if(unsupported(incoming))throw fail('unsupported-version','导入存档版本不支持，未改变本地进度');
  if(!accepted(incoming,options.validate))throw fail('invalid-import','导入存档校验失败，未改变本地进度');
  const candidate=normalized(incoming,options);
  beforeImport=rescueJournal(store.storage,store.prefix);
  verifiedCommit(store,candidate,options.validate,'restore');
  return {ok:true,profile:candidate,store};
 }catch(error){
  // Invalid input must not turn a healthy existing journal into a blocked save.
  // A commit followed by failed readback is uncertain; do not let the old UI
  // profile overwrite a possibly successful import before the user refreshes.
  const rawBackup=beforeImport?{format:'dadao.regions.import-rescue',version:1,prefix:store.prefix,...rescueJournal(store.storage,store.prefix),beforeImport}:undefined;
  const failure=resultFailure(error,error?.code==='commit-unverified'?store:undefined,rawBackup);
  return {...failure,store};
 }
}

// Keep the existing downloadable plain-profile JSON format. Export does not
// normalize or save and does not add browser/session data or journal keys.
export function exportRegionProfile(profile,{validate}={}){
 if(typeof validate!=='function'||unsupported(profile)||!accepted(profile,validate))throw fail('invalid-export','存档格式无效，无法导出可导入备份');
 return JSON.stringify(profileCopy(profile),null,2);
}
