import {loadRegionProfile,importRegionProfile} from './region-save-migration.js';
import {acquireSaveSession,createLanPreviewSession,LAN_PREVIEW_SAVE_PREFIX} from './save-session.js';
import {createExpeditionSound} from './expedition-sound.js';
import {mountCloudSavePanel} from './expedition-cloud-ui.js';
import {restoreWithBackup,readRestoreBackup} from './expedition-restore.js';
import {mountExpedition} from './expedition-ui.js';
import {mountTree} from './tree-ui.js';
import {SaveStore,validate} from './save.js';
import {normalizeProfile} from './profile.js';
const sound=createExpeditionSound();
const app=document.querySelector('#app');
const testSave=new URLSearchParams(location.search).has('test');
// The HTTP test entry isolates its journal in the current top-level tab.
const lanPreview=testSave&&!window.isSecureContext&&window.top===window;
const savePrefix=lanPreview?LAN_PREVIEW_SAVE_PREFIX:testSave?'dadao.regions.test.save':'dadao.regions.save';
const legacyPrefix=lanPreview?'dadao.lan-preview.save':testSave?'dadao.test.save':'dadao.save';
const previewSaveNote='局域网试玩 · 进度随当前标签页保留，关闭前可在「设置与存档」导出';
let storage;
try{storage=lanPreview?window.sessionStorage:window.localStorage}
catch{storage={getItem(){return null},setItem(){throw Error('浏览器存储不可用')}}}
let saveSession=null,boot,pageEnded=false;
window.addEventListener('pagehide',()=>{pageEnded=true;saveSession?.release()});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
app.textContent='正在保护并读取本地进度…';
try{
 saveSession=lanPreview?createLanPreviewSession():await acquireSaveSession(savePrefix);
 if(pageEnded){saveSession.release();throw Object.assign(Error('页面已离开，请重新打开游戏读取进度'),{code:'save-session-ended'})}
 boot=loadRegionProfile(storage,{prefix:savePrefix,legacyPrefix,session:saveSession,createStore:(s,prefix)=>new SaveStore(s,prefix,{session:saveSession}),normalize:normalizeProfile,validate,validateLegacy:q=>validate(q)&&(!q.expedition||q.expedition.version===1)});
}catch(error){
 // A second page must not migrate, initialize, import or play with an old
 // checkpoint. Read only this game's journal for an optional rescue export.
 const readErrors=[],read=suffix=>{try{return storage.getItem(savePrefix+suffix)}catch{readErrors.push({key:suffix,code:'read-failed'});return null}};
 const rawBackup={prefix:savePrefix,head:read('.head'),slots:[0,1,2].map(i=>read('.slot'+i)),readErrors};
 boot={ok:false,error,code:error.code,rawBackup,store:new SaveStore(storage,savePrefix)};
}
// BFCache returns reload above: the old in-memory profile never regains a lease.
const store=boot.store;let p=boot.ok?boot.profile:null,bootFailure=boot.ok?null:boot;
let cleanupCloud=null;
let expeditionEntry='world';let cleanupExpedition=null;let cleanupTree=null;const treeView={};let treeEntry=null;
let view='title';
const btn=(label,act,cls='')=>`<button class="${cls}" data-action="${act}">${label}</button>`;
for(const type of ['contextmenu','selectstart','dragstart']){
 app.addEventListener(type,event=>{
  if(!(event.target instanceof Element&&event.target.closest('input,textarea,[contenteditable]')))event.preventDefault();
 });
}
function render(){cleanupCloud?.();cleanupCloud=null;cleanupExpedition?.();cleanupExpedition=null;cleanupTree?.();cleanupTree=null;if(bootFailure){app.innerHTML='<main class="shell"><div class="settings"><h1>进度暂未载入</h1><p>为保护旧进度，当前不能进入游戏。请先查看下方原因。若另一页面正在游戏，请关闭它后刷新本页；不要同时打开两个游戏页面。</p><p id="boot-error"></p><button data-action="export-raw">导出原始备份</button>'+(saveSession?.active?'<label class="file-button">导入有效存档<input type="file" id="import-save" accept="application/json,.json"></label>':'')+'<button data-action="reload-save">重新读取</button><p>新旧版本使用独立存档空间，旧进度未被覆盖。</p></div></main>';app.querySelector('#boot-error').textContent=bootFailure.error?.message||String(bootFailure.error||'读取失败');return}if(view==='title'){app.innerHTML='<main class="title exp-title"><section class="exp-title-card"><small>垂直俯视探索 · 科技与修仙成长</small><h1>我的小兵<br>越打越强</h1><p>探索河谷、北境与赤沙，沿途打通补给。</p><button data-action="home" aria-label="开始游戏">'+(p.expedition?'继续远征':'开始远征')+'</button><button class="exp-title-settings" data-action="settings">设置与存档</button><small>'+ (lanPreview?previewSaveNote:'进度保存在当前设备 · 建议横屏游玩') +'</small></section><div class="portrait-warning">请旋转手机，横屏体验</div></main>';return}
if(view==='home'){
 cleanupExpedition=mountExpedition(app,{
  sound,initialMode:expeditionEntry,getProfile:()=>p,
  commit:candidate=>{const ok=store.save(candidate);if(ok)p=candidate;return {ok,message:store.status}},
  onGrowth:(entry=null)=>{treeEntry=entry;view='growth';render()},
  onSettings:()=>{view='settings';render()},
 });
 expeditionEntry='world';
 return;
}
if(view==='growth'){
 const entry=treeEntry;
 treeEntry=null;
 cleanupTree=mountTree(app,{
  getProfile:()=>p,state:treeView,initialNode:entry?.node,initialPlots:entry?.plots,exitLabel:entry?.fromReport?'返回战报':entry?.fromCamp?'返回营地':undefined,
  commit:candidate=>{const ok=store.save(candidate);if(ok)p=candidate;return {ok,message:store.status}},
  onExit:()=>{expeditionEntry=entry?.fromReport?'result':entry?.fromCamp?'camp':'world';view='home';render()},
  onDeploy:()=>{expeditionEntry='army';view='home';render()},
 });
 return;
}
if(view==='settings'){app.innerHTML=`<main class="shell"><header>${btn('‹ 营地','home')}<b>设置与存档</b></header><div class="settings"><h2>游戏设置</h2>${btn(sound.enabled?'音效：开 · 点击关闭':'音效：关 · 点击开启','toggle-sound')}<h2>本地存档</h2><p>${store.status}。${lanPreview?previewSaveNote:'存档保存在当前浏览器，可导出备份并带到其他设备。'}</p>${btn('导出存档','export')}${readRestoreBackup(store)?btn('导出恢复前备份','export-rescue'):''}<label class="file-button">导入存档<input type="file" id="import-save" accept="application/json,.json"></label><small>导入会覆盖当前进度，请先备份。</small><details><summary>版本与存档兼容</summary><p>本地候选版本 0.7.0-dev.3，开放前六章。旧版云快照可在旧版恢复并导出后导入本版。</p></details><details class="settings-cloud"><summary>TapTap 云快照</summary><section id="cloud-save-panel"></section></details></div></main>`;cleanupCloud=mountCloudSavePanel(document.querySelector('#cloud-save-panel'),{getProfile:()=>p,restore:incoming=>{try{p=restoreWithBackup(store,p,incoming);return {ok:true}}catch(error){if(store.blocked){bootFailure={error,rawBackup:error.rawBackup};render()}throw error}}});return}}
app.addEventListener('click',e=>{let b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.action==='reload-save'){location.reload();return}if(b.dataset.action==='export-raw'){const blob=new Blob([JSON.stringify(bootFailure?.rawBackup||{},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='小兵原始存档保护备份.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}if(bootFailure)return;let a=b.dataset.action;if(a==='toggle-sound'){sound.setEnabled(!sound.enabled);render();return}if(a)sound.play('click');if(['home','growth','settings'].includes(a)){view=a;render()}else if(a==='export'||a==='export-rescue'){const exported=a==='export-rescue'?readRestoreBackup(store):p;if(!exported)return;const blob=new Blob([JSON.stringify(exported,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=exported===p?'小兵存档.json':'小兵恢复前备份.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}});app.addEventListener('change',async e=>{if(e.target.id!=='import-save'||!e.target.files[0])return;try{const data=JSON.parse(await e.target.files[0].text());if(!validate(data))throw Error('存档格式无效');if(confirm('导入将覆盖当前本地进度，确定继续？')){const candidate=normalizeProfile(data);candidate.revision=Math.max(candidate.revision,p?.revision||0);const restored=importRegionProfile(store,candidate,{normalize:normalizeProfile,validate});if(!restored.ok){if(store.blocked){bootFailure=restored;render()}throw restored.error}p=restored.profile;bootFailure=null;render()}}catch(err){alert('导入失败：'+err.message)}});render();
