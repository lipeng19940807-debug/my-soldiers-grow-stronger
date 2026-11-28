import {validate} from './save.js';

// TapTap H5 contract (not the native SDK): cloud-save-tutorial/,
// CloudSaveManager.createArchive/, CloudSaveManager.getArchiveData/ and
// FileSystemManager.writeFile/. No login, remote deletion, update or local restore.
export const CLOUD_SAVE_NOTICE='将当前游戏进度上传至 TapTap 当前账号，创建独立云快照，不覆盖已有云档或本地进度。不上传账号凭据；此功能不是自动同步。区域版列表仅显示区域版快照，不显示或修改旧版云档；本游戏新旧版本合计最多20份云快照。';
// Region snapshots must never match the stable v1 client's list prefix.
// Old archives remain untouched; migration/import is an explicit local flow.
const PREFIX='soldiers_regions_snapshot_',LEGACY_PREFIX='soldiers_snapshot_';
const FORMAT='soldiers.regions.snapshot',LIMIT=1024*1024,COOLDOWN=61000;
const named=(archive,prefix)=>typeof archive?.name==='string'&&archive.name.startsWith(prefix);
const gates=new WeakMap();
class CloudSaveError extends Error { constructor(code,message){super(message);this.code=code;} }
const failure=(code,message)=>new CloudSaveError(code,message);
const fields=s=>Object.fromEntries(s.split(' ').map(k=>[k,true]));
const veteran=fields('wins flawless');
const row={...fields('trained merc deployed level skill battleXp'),veteran};
const honors={...fields('awards controlledObjectives zeroLossSquads'),bonusLoot:fields('food materials spirit')};
const report={
 ...fields('version region kind targetId day enemyCount difficulty terrain initial survivors'),
 loot:fields('gold food xp materials spirit'),
 honors,
 rows:[{...fields('type level skill initial survivors battleXpGained levelAfter veteranXp'),veteran}],
};
const regionalState={
 ...fields('version explored forts events outposts retreatId elapsed'),
 player:fields('x y'),
 patrols:[fields('id x y alive mode lostSeconds routeIndex respawnAt')],
};
const shape={
 ...fields('schema revision gold xp materials spirit branch tech cleared wins upgrades lastBattle updated loadout'),
 items:fields('medkit crate'),
 progression:fields('version learned'),
 tree:{...fields('version learned blueprints recruited veteranUnits migratedFrom legacyLearned'),buildings:{'*':true}},
 expedition:{
  ...fields('version seed food day dayProgress explored forts events encounterSerial supportUsed frontierWins currentRegion'),
  north:regionalState,
  regions:{desert:{
   ...regionalState,disruptedConvoys:true,
   patrols:[fields('id x y alive mode lostSeconds routeIndex departAt respawnAt')],
  }},
  army:{'*':row},
  endDayAnchor:fields('x y region'),
  formationDraft:{key:true,slots:[{type:true,count:true,order:fields('kind x y laneId targetSlot')}]},
  production:fields('farm shop'),
  player:fields('x y'),
  patrols:[fields('id x y alive respawnDay respawnAt')],
  lastSettlement:{...fields('id result'),report},
  pendingEncounter:{
   ...fields('id kind seed enemyCount difficulty targetId terrain region contentVersion name frontierRoster'),
   army:[fields('type count merc level skill')],
  },
 },
};
// Reject unknown fields rather than accidentally uploading browser/session data.
// A new game schema must explicitly extend this allowlist before it can upload.
function allowed(value,spec){
 if(value===null||value===undefined)return true;
 if(spec===true)return Array.isArray(value)?value.every(v=>v===null||['string','number','boolean'].includes(typeof v)):['string','number','boolean'].includes(typeof value);
 if(Array.isArray(spec))return Array.isArray(value)&&value.every(v=>allowed(v,spec[0]));
 return typeof value==='object'&&!Array.isArray(value)&&Object.entries(value).every(([k,v])=>Object.hasOwn(spec,k)?allowed(v,spec[k]):Object.hasOwn(spec,'*')&&allowed(v,spec['*']));
}
function profileCopy(profile){
 let p;try{p=JSON.parse(JSON.stringify(profile));delete p._pendingCommit;}catch{throw failure('invalid','游戏进度无法序列化，本地进度未改变');}
 if(p?.expedition?.version!==2||!validate(p)||!allowed(p,shape))throw failure('invalid','游戏进度格式不支持云快照，请先导出本地备份');
 return p;
}
function publicError(error){
 if(error instanceof CloudSaveError)return error;
 const code=Number(error?.errno);
 const messages={400001:'上传过于频繁，请至少等待61秒',400003:'云档数量已满，请先在平台管理备份',400005:'云存储空间不足',400100:'TapTap 云存档尚未就绪，请检查宿主和登录状态'};
 return failure('host-error',messages[code]||'TapTap 云存档请求失败，请检查网络、宿主和登录状态；本地进度未改变');
}
export class ExpeditionCloudSave {
 constructor({getTap=()=>globalThis.tap,now=()=>Date.now(),timeoutMs=15000}={}){this.getTap=getTap;this.now=now;this.timeoutMs=timeoutMs;this.busy=false;}
 capability(){try{const tap=this.getTap();if(!tap||typeof tap.getCloudSaveManager!=='function'||typeof tap.getFileSystemManager!=='function')return {available:false,message:'当前环境不支持 TapTap 云存档，请使用本地保存和导出备份'};
 const cloud=tap.getCloudSaveManager(),fs=tap.getFileSystemManager();
 if(!['createArchive','getArchiveList','getArchiveData'].every(k=>typeof cloud?.[k]==='function')||!['writeFile','readFile'].every(k=>typeof fs?.[k]==='function')||typeof tap.env?.USER_DATA_PATH!=='string'||!tap.env.USER_DATA_PATH.startsWith('tapfile://'))return {available:false,message:'TapTap 云存档或文件系统能力不完整，请保留本地备份'};
 return {available:true,message:'宿主接口可用，账号和网络状态需请求后确认'};
 }catch{return {available:false,message:'TapTap 云存档尚未就绪，请保留本地备份'};}}
 context(){const status=this.capability();if(!status.available)throw failure('unavailable',status.message);const tap=this.getTap();if(!gates.has(tap))gates.set(tap,{last:-Infinity,uncertain:false,busy:false});return {tap,cloud:tap.getCloudSaveManager(),fs:tap.getFileSystemManager(),gate:gates.get(tap)};}
 call(target,method,options){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(failure('timeout','云存档请求超时，结果尚未确认；请勿重复上传')),this.timeoutMs);const done=fn=>value=>{clearTimeout(timer);fn(value);};try{const result=target[method]({...options,success:done(resolve),fail:done(reject)});if(result&&typeof result.then==='function')result.then(done(resolve),done(reject));}catch(e){done(reject)(e);}});}
 async run(fn){if(this.busy)throw failure('busy','云存档正在处理，请勿重复操作');this.busy=true;try{return await fn(this.context());}catch(e){throw publicError(e);}finally{this.busy=false;}}
 async list(context){const res=await this.call(context.cloud,'getArchiveList',{});if(!Array.isArray(res?.saves))throw failure('invalid-list','云档列表格式异常，未上传任何进度');return res.saves;}
 async listSnapshots(){return this.run(async c=>(await this.list(c)).filter(x=>named(x,PREFIX)).map(x=>({uuid:x.uuid,fileId:x.fileId,name:x.name,modifiedTime:x.modifiedTime})));}
 async read(c,archive){if(typeof archive?.uuid!=='string'||!archive.uuid||typeof archive.fileId!=='string'||!archive.fileId)throw failure('invalid','云档标识无效');const downloaded=await this.call(c.cloud,'getArchiveData',{archiveUUID:archive.uuid,archiveFileId:archive.fileId});if(typeof downloaded?.filePath!=='string'||!downloaded.filePath.startsWith('tapfile://'))throw failure('invalid','云档下载路径无效');const res=await this.call(c.fs,'readFile',{filePath:downloaded.filePath,encoding:'utf8'});if(typeof res?.data!=='string'||new TextEncoder().encode(res.data).length>LIMIT)throw failure('invalid','云档内容无效或过大');return res.data;}
 async readSnapshot(archive){return this.run(async c=>{if(!named(archive,PREFIX))throw failure('invalid','区域版仅支持独立区域云快照；旧版进度请先通过本地迁移或导入备份');const raw=await this.read(c,archive);let data;try{data=JSON.parse(raw);}catch{throw failure('invalid','云档内容损坏，本地进度未改变');}if(data?.format!==FORMAT||data.version!==1)throw failure('invalid','云档格式不支持');return {profile:profileCopy(data.profile),createdAt:data.createdAt};});}
 async createSnapshot(profile,{confirm}={}){
 return this.run(async c=>{
  const {gate}=c;if(gate.busy)throw failure('busy','云存档正在处理，请勿重复操作');
  if(gate.uncertain)throw failure('uncertain','上次上传结果尚未确认，请检查云档列表，勿重复上传');
  if(this.now()-gate.last<COOLDOWN)throw failure('cooldown','请等待61秒后再上传云快照');
  gate.busy=true;let uploading=false;
  try{
   const p=profileCopy(profile),createdAt=this.now(),raw=JSON.stringify({format:FORMAT,version:1,createdAt,profile:p});
   if(new TextEncoder().encode(raw).length>LIMIT)throw failure('too-large','游戏快照过大，请使用本地导出');
   const saves=await this.list(c);
   // Hidden legacy snapshots still consume this game's shared archive quota.
   if(saves.filter(x=>named(x,PREFIX)||named(x,LEGACY_PREFIX)).length>=20)throw failure('quota','本游戏新旧版本合计已保留20份云快照，请先在平台管理旧备份；不会自动删除');
   if(typeof confirm!=='function'||await confirm(Object.freeze({notice:CLOUD_SAVE_NOTICE,revision:p.revision,createdAt,existingCount:saves.length}))!==true)return {status:'cancelled'};
   // Unique names + createArchive only: stale devices never overwrite remote saves.
   const name=PREFIX+createdAt.toString(36)+'_'+Math.random().toString(36).slice(2,10);
   const archiveFilePath=c.tap.env.USER_DATA_PATH+'/'+name+'.json';
   await this.call(c.fs,'writeFile',{filePath:archiveFilePath,data:raw,encoding:'utf8'});
   gate.last=this.now();uploading=true;
   const archive=await this.call(c.cloud,'createArchive',{archiveMetaData:{name,summary:'Manual region game progress snapshot',extra:FORMAT+'.v1'},archiveFilePath});
   const verified=await this.read(c,archive);
   if(verified!==raw)throw failure('verification','云端读回校验失败，不能确认备份成功；本地进度未改变');
   uploading=false;return {status:'verified',archive:{uuid:archive.uuid,fileId:archive.fileId,name},createdAt};
  }catch(e){if(uploading){gate.uncertain=true;throw failure('uncertain','云快照可能已经创建，但未完成读回核验。请检查云档列表；不要重复上传。本地进度未改变');}throw e;}finally{gate.busy=false;}
 });}
}
