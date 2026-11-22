import {loadRegionProfile,importRegionProfile} from './region-save-migration.js';
import {acquireSaveSession} from './save-session.js';
import {createExpeditionSound} from './expedition-sound.js';
import {mountCloudSavePanel} from './expedition-cloud-ui.js';
import {restoreWithBackup,readRestoreBackup} from './expedition-restore.js';
import {mountExpedition} from './expedition-ui.js';
import {mountTree} from './tree-ui.js';
import {TREE_CHAPTERS} from './tree-data.js';
import {treeHas} from './tree-progression.js';
import {CHAPTER_LEVELS,CHAPTER_GOALS} from './tree-battle.js';
import {Battle,CoverPlanner,COVER_PLACEMENT,LEVELS,UNITS,unitAvailable,fresh,rank,unlocked,upgradeCost,upgrade,reward,learnBranch,unitDisplayName} from './game.js';
import {SaveStore,validate} from './save.js';
import {nodeStatus} from './progression.js';
import {drawBattlefield,drawUnit,drawCamp,drawCombatEffects} from './art.js';
import {normalizeProfile} from './profile.js';
const sound=createExpeditionSound();
const app=document.querySelector('#app');let storage;try{storage=localStorage}catch{storage={getItem(){return null},setItem(){throw Error('浏览器存储不可用')}}}
const testSave=new URLSearchParams(location.search).has('test');
const savePrefix=testSave?'dadao.regions.test.save':'dadao.regions.save';
let saveSession=null,boot,pageEnded=false;
window.addEventListener('pagehide',()=>{pageEnded=true;saveSession?.release()});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
app.textContent='正在保护并读取本地进度…';
try{
 saveSession=await acquireSaveSession(savePrefix);
 if(pageEnded){saveSession.release();throw Object.assign(Error('页面已离开，请重新打开游戏读取进度'),{code:'save-session-ended'})}
 boot=loadRegionProfile(storage,{prefix:savePrefix,legacyPrefix:testSave?'dadao.test.save':'dadao.save',session:saveSession,createStore:(s,prefix)=>new SaveStore(s,prefix,{session:saveSession}),normalize:normalizeProfile,validate,validateLegacy:q=>validate(q)&&(!q.expedition||q.expedition.version===1)});
}catch(error){
 // A second page must not migrate, initialize, import or play with an old
 // checkpoint. Read only this game's journal for an optional rescue export.
 const readErrors=[],read=suffix=>{try{return storage.getItem(savePrefix+suffix)}catch{readErrors.push({key:suffix,code:'read-failed'});return null}};
 const rawBackup={prefix:savePrefix,head:read('.head'),slots:[0,1,2].map(i=>read('.slot'+i)),readErrors};
 boot={ok:false,error,code:error.code,rawBackup,store:new SaveStore(storage,savePrefix)};
}
// BFCache returns reload above: the old in-memory profile never regains a lease.
const store=boot.store;let p=boot.ok?boot.profile:null,bootFailure=boot.ok?null:boot;let cancelBattlePointer=null;
let cleanupCloud=null;
let expeditionEntry='world';let cleanupExpedition=null;let cleanupTree=null;const treeView={};
let speed=1;let view='title',battle=null,chosen=1,camera=0,spawnY=200,placed=0,selectedType=0,deployMode='units',coverPlanner=null,coverPointer=null,stopCoverGesture=null,mapSeed=null,last=0,raf=0,settled=false;
function save(){const ok=store.save(p);if(!ok)alert('存档未保存：'+store.status);return ok}
const btn=(label,act,cls='')=>`<button class="${cls}" data-action="${act}">${label}</button>`;
for(const type of ['contextmenu','selectstart','dragstart']){
 app.addEventListener(type,event=>{
  if(!(event.target instanceof Element&&event.target.closest('input,textarea,[contenteditable]')))event.preventDefault();
 });
}
window.addEventListener('blur',()=>cancelBattlePointer?.());
document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelBattlePointer?.()});
function render(){cleanupCloud?.();cleanupCloud=null;cleanupExpedition?.();cleanupExpedition=null;cleanupTree?.();cleanupTree=null;cancelAnimationFrame(raf);cancelBattlePointer?.();cancelBattlePointer=null;battle=null;if(bootFailure){app.innerHTML='<main class="shell"><div class="settings"><h1>进度暂未载入</h1><p>为保护旧进度，当前不能进入游戏。请先查看下方原因。若另一页面正在游戏，请关闭它后刷新本页；不要同时打开两个游戏页面。</p><p id="boot-error"></p><button data-action="export-raw">导出原始备份</button>'+(saveSession?.active?'<label class="file-button">导入有效存档<input type="file" id="import-save" accept="application/json,.json"></label>':'')+'<button data-action="reload-save">重新读取</button><p>新旧版本使用独立存档空间，旧进度未被覆盖。</p></div></main>';app.querySelector('#boot-error').textContent=bootFailure.error?.message||String(bootFailure.error||'读取失败');return}if(view==='title'){app.innerHTML='<main class="title exp-title"><section class="exp-title-card"><small>垂直俯视探索 · 科技与修仙成长</small><h1>我的小兵<br>越打越强</h1><p>探索河谷与北境，打通驿路补给。</p><button data-action="home" aria-label="开始游戏">'+(p.expedition?'继续远征':'开始远征')+'</button><button class="exp-title-settings" data-action="settings">设置与存档</button><small>进度保存在当前设备 · 建议横屏游玩</small></section><div class="portrait-warning">请旋转手机，横屏体验</div></main>';return}
if(view==='home'||view==='levels'){cleanupExpedition=mountExpedition(app,{sound,initialMode:expeditionEntry,getProfile:()=>p,commit:candidate=>{const ok=store.save(candidate);if(ok)p=candidate;return {ok,message:store.status}},onGrowth:()=>{view='growth';render()},onSettings:()=>{view='settings';render()}});expeditionEntry='world';return}
if(view==='home'){app.innerHTML=`<main class="shell"><header><b>⚑ 我的小兵越打越强</b><span>指挥 Lv.${rank(p)}　经验 ${p.xp%120}/120　金币 ${p.gold}　营材 ${p.materials||0}　灵材 ${p.spirit||0}</span>${btn('设置','settings')}</header><section class="camp"><canvas id="camp-canvas" aria-label="部落营地"></canvas><div class="home-actions">${btn('⚔ 出征','levels','primary')}${btn('🌳 成长树 / 营地','growth')}</div><p>木石扎营 → 石阵守口 → 青铜立寨 → 铁器与筑基 · 前 80 节点</p><small>进度保存在当前浏览器，换设备不会同步。</small></section></main>`;const c=document.querySelector('#camp-canvas');let ctx=c.getContext('2d');c.width=900;c.height=350;drawCamp(ctx,displayBranch(),{era:activeEra(),firepit:nodeStatus(p,'P17').state==='learned'});return}
if(view==='levels'){app.innerHTML=`<main class="shell"><header>${btn('‹ 营地','home')}<b>四篇成长路线 · 山口十据点</b><span>金币 ${p.gold} / 灵材 ${p.spirit||0}</span></header>${CHAPTER_LEVELS.map((ids,i)=>`<section class="chapter-section"><h2>${i+1}. ${TREE_CHAPTERS[i]}</h2><p>${CHAPTER_GOALS[i]}</p><div class="level-grid">${ids.map(id=>{const l=LEVELS[id-1];return `<button data-level="${id}" ${id>unlocked(p)?'disabled':''}><strong>${String(id).padStart(2,'0')}</strong><b>${l.name}</b><small>${p.cleared.includes(id)?'已收复 · 可重复挑战':id===unlocked(p)?'可出征':'前关解锁'}</small></button>`}).join('')}</div></section>`).join('')}<p class="hint">沿用十个据点战役；四章成长路线均可在这些关卡中试验。每次胜利获得金币、营材和灵材，重复挑战可持续发展。</p></main>`;return}
if(view==='growth'){cleanupTree=mountTree(app,{getProfile:()=>p,state:treeView,commit:candidate=>{const ok=store.save(candidate);if(ok)p=candidate;return {ok,message:store.status}},onExit:()=>{view='home';render()},onDeploy:()=>{expeditionEntry='army';view='home';render()}});return}
if(view==='settings'){app.innerHTML=`<main class="shell"><header>${btn('‹ 营地','home')}<b>设置与存档</b></header><div class="settings"><h2>游戏设置</h2>${btn(sound.enabled?'音效：开 · 点击关闭':'音效：关 · 点击开启','toggle-sound')}<small>轻量操作音效，首次点击后播放；切到后台自动停止。</small><p>远征战斗可点击「战速」在 1×、1.5×、2× 和 3× 之间切换；探索与战斗均可暂停。</p><h2>本地存档</h2><p>${store.status}。存档仅保存在当前浏览器；导出备份可手动带到其他设备。</p>${btn('导出存档','export')}${readRestoreBackup(store)?btn('导出恢复前备份','export-rescue'):''}<label class="file-button">导入存档<input type="file" id="import-save" accept="application/json,.json"></label><small>导入会覆盖当前进度，请先备份。</small><p>远征候选版 0.7.0-dev.1（第五章火药初燃、本地开发候选）：垂直俯视地图、探索与奇遇、有限军队、粮食军饷和营地生产。已开放前五章100节点，后140节点仍为规划。第五章效果仅用于远征。多地区自测候选；旧版本地进度保留，跨宿主可能需手动导出导入。真实云存档及手机宿主仍未验收。</p><p>区域版云快照与旧版分开显示。旧云档可先在旧版恢复并导出，再到本版导入；不要删除旧档。</p><section id="cloud-save-panel"></section></div></main>`;cleanupCloud=mountCloudSavePanel(document.querySelector('#cloud-save-panel'),{getProfile:()=>p,restore:incoming=>{try{p=restoreWithBackup(store,p,incoming);return {ok:true}}catch(error){if(store.blocked){bootFailure={error,rawBackup:error.rawBackup};render()}throw error}}});return}}
function activeEra(){return nodeStatus(p,'N01').state==='learned'?'N':nodeStatus(p,'S01').state==='learned'?'S':'P'}
function displayBranch(){const a=nodeStatus(p,'cultivation').state==='learned',b=nodeStatus(p,'firearms').state==='learned';return a&&b?'fusion':a?'cultivation':b?'technology':'none'}
function branchName(){return {none:'共同起点',cultivation:'修仙',technology:'科技',fusion:'已学习修仙和科技'}[p.branch]}
function branchButton(key,title,desc){const owned=p.branch===key||p.branch==='fusion';return `<button data-branch="${key}" ${owned||p.gold<100?'disabled':''}><b>${title}</b><small>${desc}</small><span>${owned?'已解锁':'100 金币解锁'}</span></button>`}
function briefing(id){if(chosen!==id)mapSeed=null;chosen=id;view='brief';let l=LEVELS[id-1];app.innerHTML=`<main class="shell"><header>${btn('‹ 选关','levels')}<b>第 ${id} 关 · ${l.name}</b><span>胜利 ${l.gold} 金币 / ${l.xp} 经验</span></header><div class="brief roster"><div class="brief-copy"><div class="eyebrow">战前准备 / 选择编队</div><h2>带上三种兵</h2><p>先选择最多三种兵。前往成长树招募新兵种。战前布置掩体与初始部队，开战后点兵种增援。敌人预先可见，拖动战场查看地形。受伤小兵会寻找掩体，三人集结可喊话冲锋；木盾能抵挡冲锋。</p><p>选中的兵种：${p.loadout.map(i=>unitDisplayName(p,i)).join('、')}</p><div>${btn('开始布置','deploy','primary')}${btn('成长树','growth')}${btn('返回','levels')}</div></div><div class="roster-grid">${UNITS.map((u,i)=>!unitAvailable(p,i)&&i>2?'':`<button data-loadout="${i}" class="${p.loadout.includes(i)?'active':''}" ${!unitAvailable(p,i)?'disabled':''}><b>${unitDisplayName(p,i)}</b><small>${u.role} · ${u.cost}补给</small><small>${u.ability}</small><span>${p.loadout.includes(i)?'✓ 已携带':unitAvailable(p,i)?'点击携带':'发展后解锁'}</span></button>`).join('')}</div></div></main>`}
function startDeploy(){battle=new Battle(chosen,p,undefined,mapSeed===null?{}:{seed:mapSeed});mapSeed=battle.seed;battle.prepareEnemies();battle.paused=false;view='deploy';camera=0;spawnY=200;placed=0;selectedType=p.loadout[0];deployMode='units';coverPlanner=new CoverPlanner(battle);coverPointer=null;settled=false;battleShell();draw();}
function battleShell(){
 app.innerHTML=`<main class="battle"><header class="battle-head"><b>山口 ${chosen}/10</b><span id="base0"></span><span id="time"></span><span id="base1"></span>${btn(speed+'×','speed')}${btn('暂停','pause')}</header><div class="arena"><canvas aria-label="二维战场；掩体模式拖动预览，确认后放置"></canvas><div class="arena-tip" id="tip"></div><canvas class="minimap" aria-label="战场全景，点击跳转"></canvas></div><div class="battle-bottom"><div class="unit-bar">${p.loadout.map(i=>{let u=UNITS[i];return `<button data-unit="${i}" id="unit${i}"><b>${unitDisplayName(p,i)}</b><small>${u.cost} 补给</small></button>`}).join('')}</div><div class="cover-editor" hidden><div id="cover-status" role="status" aria-live="polite" aria-atomic="true"></div><div class="cover-actions">${btn('旋转 90°','rotate')}${btn('确认放置','confirm-cover','primary')}${btn('取消预览','cancel-cover')}${btn('撤销上次','undo-cover')}</div></div><div class="command"><span id="supply"></span><span class="cover-tools">${btn('摆兵','mode-units')}${btn('掩体 0/3','mode-cover')}</span>${btn('开始战斗','fight','primary')}<span class="item-tools"><button data-item="medkit" id="medkit">治疗</button><button data-item="crate" id="crate">补给</button></span>${btn('撤退','retreat')}</div></div></main>`;
 const canvas=app.querySelector('canvas');let down=null;
 const position=e=>{const r=canvas.getBoundingClientRect(),scale=r.height/400;return {x:camera+(e.clientX-r.left)/scale,y:(e.clientY-r.top)/scale,scale,rect:r}};
 const preview=e=>{if(!down||view!=='deploy'||deployMode!=='cover')return;const point=position(e);coverPointer={x:point.x,y:point.y};coverPlanner.preview(point.x,point.y+down.offset/point.scale);updateHud();draw()};
 stopCoverGesture=()=>{const id=down?.id;down=null;coverPointer=null;if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id)};
 const cancelGesture=()=>{
  if(!down)return;
  const id=down.id;
  if(down.cover){coverPlanner.draft=down.before;coverPlanner.angle=down.angle}
  down=null;coverPointer=null;
  if(canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  updateHud();draw();
 };
 cancelBattlePointer=cancelGesture;
 canvas.addEventListener('pointerdown',e=>{
  if(down||e.isPrimary===false||e.button>0)return;
  const point=position(e),isCover=view==='deploy'&&deployMode==='cover';
  down={id:e.pointerId,x:e.clientX,y:e.clientY,camera,cover:isCover,before:isCover&&coverPlanner.draft?{...coverPlanner.draft}:null,angle:coverPlanner?.angle||0,offset:0,selected:false};
  canvas.setPointerCapture(e.pointerId);
  if(isCover){
   // Keep the ghost a full touch target away from the finger. At the top edge,
   // put it below instead; keep that offset fixed throughout this gesture.
   if(e.pointerType==='touch'||e.pointerType==='pen')down.offset=e.clientY-point.rect.top<70?52:-52;
   const radius=Math.max(32,24/point.scale),near=battle.covers.filter(c=>c.owner==='player'&&Math.hypot(c.x-point.x,c.y-point.y)<radius).sort((a,b)=>Math.hypot(a.x-point.x,a.y-point.y)-Math.hypot(b.x-point.x,b.y-point.y))[0];
   if(near){coverPlanner.select(near.id);down.selected=true;updateHud();draw()}
   else preview(e);
  }
 });
 canvas.addEventListener('pointermove',e=>{
  if(!down||down.id!==e.pointerId)return;
  if(down.cover){if(!down.selected||Math.hypot(e.clientX-down.x,e.clientY-down.y)>7){down.selected=false;preview(e)}return}
  let scale=canvas.clientHeight/400;camera=Math.max(0,Math.min(1800-canvas.clientWidth/scale,down.camera-(e.clientX-down.x)/scale));draw();
 });
 canvas.addEventListener('pointerup',e=>{
  if(!down||down.id!==e.pointerId)return;
  if(down.cover){if(!down.selected)preview(e)}
  else if(Math.hypot(e.clientX-down.x,e.clientY-down.y)<10){const point=position(e);spawnY=Math.max(30,Math.min(370,point.y));if(view==='deploy')place(point.x);else if(view==='battle')battle.setRally(Math.max(100,Math.min(900,point.x)),spawnY)}
  down=null;coverPointer=null;if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);updateHud();draw();
 });
 canvas.addEventListener('pointercancel',e=>{if(down?.id===e.pointerId)cancelGesture()});
 canvas.addEventListener('lostpointercapture',e=>{if(down?.id===e.pointerId)cancelGesture()});
 let mini=app.querySelector('.minimap');mini.addEventListener('pointerdown',e=>{e.stopPropagation();if(down)return;let rect=mini.getBoundingClientRect(),scale=canvas.clientHeight/400,visible=canvas.clientWidth/scale;camera=Math.max(0,Math.min(1800-visible,(e.clientX-rect.left)/rect.width*1800-visible/2));draw()});
 window.addEventListener('resize',draw);updateHud();
}
function place(worldX){if(placed>=3)return;const ok=battle.initial(selectedType,spawnY);if(ok){battle.units[battle.units.length-1].x=Math.max(70,Math.min(550,worldX));placed++;if(placed===3)document.querySelector('[data-action=fight]').textContent='开始战斗';updateHud()}}
function cancelCoverPreview(){stopCoverGesture?.();coverPlanner?.cancel();coverPointer=null}
function setDeployMode(mode){cancelCoverPreview();deployMode=mode;if(mode==='cover')camera=0;updateHud();draw()}
function flashTip(t){let el=document.querySelector('#tip');if(el){el.textContent=t;setTimeout(()=>{if(battle)updateHud()},1600)}}
function updateHud(){
 if(!battle||!document.querySelector('#base0'))return;
 const isCover=view==='deploy'&&deployMode==='cover',draft=coverPlanner?.draft,status=coverPlanner?.validation(),count=battle.covers.filter(c=>c.owner==='player').length;
 document.querySelector('#base0').textContent='我方 '+Math.ceil(battle.base[0]);document.querySelector('#base1').textContent='敌方 '+Math.ceil(battle.base[1]);
 document.querySelector('#time').textContent=view==='deploy'?`布置 ${placed}/3`:`${Math.floor(battle.time)}/180秒`;
 document.querySelector('#supply').textContent=view==='deploy'?`初始部队 ${placed}/3`:`补给 ${Math.floor(battle.supply)}/160${battle.rations>0?' · 口粮 '+battle.rations:''}`;
 document.querySelector('#tip').textContent=view==='deploy'?(isCover?'拖动调整预览 · 点确认后生效 · 小地图查看全场':'点兵种后在左侧布置 · 左右拖动查看敌阵'+(treeHas(p,'B02')?' · 瞭望：敌援从右侧标记区进入':'')):'拖动战场 · 点击己方区域设置增援集结点';
 document.querySelector('.battle-bottom').classList.toggle('is-cover',isCover);
 document.querySelector('.cover-editor').hidden=!isCover;
 const statusEl=document.querySelector('#cover-status');statusEl.textContent=status?.reason||'';statusEl.classList.toggle('invalid',!!draft&&!status.ok&&status.code!=='unchanged');
 document.querySelector('.cover-tools').style.display=view==='deploy'?'':'none';document.querySelector('.item-tools').style.display=view==='battle'?'':'none';
 const modeButton=document.querySelector('[data-action=mode-cover]');modeButton.textContent=`${battle.playerCoverName||'掩体'} ${count}/${COVER_PLACEMENT.limit}`;modeButton.classList.toggle('active',isCover);modeButton.setAttribute('aria-pressed',String(isCover));
 const unitMode=document.querySelector('[data-action=mode-units]');unitMode.classList.toggle('active',!isCover);unitMode.setAttribute('aria-pressed',String(!isCover));
 document.querySelector('[data-action=rotate]').disabled=!draft;
 const confirmButton=document.querySelector('[data-action=confirm-cover]');confirmButton.disabled=!status?.ok;confirmButton.textContent=draft?.id!=null?'确认调整':'确认放置';
 document.querySelector('[data-action=cancel-cover]').disabled=!draft;document.querySelector('[data-action=undo-cover]').disabled=!coverPlanner?.canUndo;
 for(const k of ['medkit','crate']){let el=document.querySelector('#'+k),n=p.items[k]-(battle.usedItems[k]||0);el.textContent=(k==='medkit'?'治疗':'补给')+' ×'+n;el.disabled=n<=0||battle.itemCooldown>0}
 const fight=document.querySelector('[data-action=fight]');fight.style.display=view==='deploy'?'':'none';fight.disabled=placed<3||!!draft;fight.title=draft?'请先确认或取消掩体预览':'';
 document.querySelector('[data-action=pause]').style.display=view==='deploy'?'none':'';
 p.loadout.forEach(i=>{let u=UNITS[i],el=document.querySelector('#unit'+i);el.disabled=!unitAvailable(p,i)||(view==='battle'&&(battle.supply<u.cost||battle.cooldowns[i]>0));el.classList.toggle('active',view==='deploy'&&deployMode==='units'&&selectedType===i);el.querySelector('small').textContent=!unitAvailable(p,i)?'军营解锁':view==='deploy'?'免费布置':`${u.cost} 补给${battle.cooldowns[i]>0?' · 冷却':''}`});
}
function drawCoverPreview(x){
 if(view!=='deploy'||deployMode!=='cover')return;
 x.save();x.fillStyle='rgba(58,117,181,.10)';x.fillRect(220,45,330,310);x.strokeStyle='#426f9f';x.lineWidth=2;x.setLineDash([7,5]);x.strokeRect(220,45,330,310);x.setLineDash([]);
 x.font='bold 12px sans-serif';x.textAlign='center';x.fillStyle='#345a82';x.fillText('己方可布置区域',385,383);x.fillStyle='#8b5146';x.fillText('出生通路',115,383);
 const d=coverPlanner?.draft;if(!d){x.restore();return}
 const status=coverPlanner.validation(),valid=status.ok||status.code==='unchanged',color=valid?'#367bc0':'#c1463f';
 if(d.id!==null){const original=battle.covers.find(c=>c.id===d.id);if(original){x.strokeStyle='#365f91';x.setLineDash([5,4]);x.beginPath();x.arc(original.x,original.y,34,0,Math.PI*2);x.stroke();x.setLineDash([])}}
 if(coverPointer){x.strokeStyle=color;x.lineWidth=2;x.setLineDash([4,4]);x.beginPath();x.moveTo(coverPointer.x,coverPointer.y);x.lineTo(d.x,d.y);x.stroke();x.setLineDash([]);x.beginPath();x.arc(coverPointer.x,coverPointer.y,7,0,Math.PI*2);x.stroke()}
 x.save();x.translate(d.x,d.y);x.strokeStyle=color;x.fillStyle=valid?'rgba(77,149,222,.26)':'rgba(209,73,61,.28)';x.lineWidth=3;x.beginPath();x.arc(0,0,34,0,Math.PI*2);x.fill();x.stroke();
 x.rotate(d.angle+Math.PI/2);x.fillStyle=valid?'#8db9e1':'#e6a39a';x.fillRect(-25,-17,50,28);x.strokeRect(-25,-17,50,28);for(let i=-2;i<=2;i++){x.beginPath();x.moveTo(i*10,-22);x.lineTo(i*10,16);x.stroke()}x.restore();
 x.font='bold 12px sans-serif';x.textAlign='center';const label=status.code==='unchanged'?'已选中':valid?'可放置':'不可放置';x.lineWidth=4;x.strokeStyle='#e4dccd';x.strokeText(label,d.x,d.y-42);x.fillStyle=color;x.fillText(label,d.x,d.y-42);x.restore();
}
function draw(){if(!battle||!document.querySelector('.arena canvas'))return;const c=document.querySelector('.arena canvas'),dpr=Math.min(devicePixelRatio||1,2),w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;c.width=w*dpr;c.height=h*dpr;const x=c.getContext('2d');x.scale(dpr,dpr);const s=h/400;x.scale(s,s);x.translate(-camera,0);const visible=w/s;drawBattlefield(x,{camera,visible,battle});const labeledGroups=new Set();for(const u of [...battle.units].sort((a,b)=>a.y-b.y)){drawUnit(x,u);const groupKey=u.tactic==='retreat'?null:u.rallyGroup;if(u.tactic&&u.tactic!=='advance'&&(groupKey==null||!labeledGroups.has(groupKey))){if(groupKey!=null)labeledGroups.add(groupKey);const label={retreat:'撤向掩体',cover:'掩护',rally:'集结',shout:'冲啊！',charge:'冲锋'}[u.tactic];if(label){x.font='bold 11px sans-serif';x.textAlign='center';x.lineWidth=3;x.strokeStyle='#302a26';x.strokeText(label,u.x,u.y-41);x.fillStyle=u.tactic==='shout'?'#ffeaa2':'#f3e7d0';x.fillText(label,u.x,u.y-41)}}}for(const e of battle.events||[]){if(e.kind==='counter'){x.font='bold 10px sans-serif';x.textAlign='center';x.fillStyle='#fff2d2';x.fillText('盾挡！',e.x,e.y-48)}}drawCombatEffects(x,battle,camera,visible);if(battle.rally){x.fillStyle='#566f9b';x.beginPath();x.arc(battle.rally.x,battle.rally.y,5,0,7);x.fill();x.fillRect(battle.rally.x,battle.rally.y-24,2,24)}drawCoverPreview(x);const mini=document.querySelector('.minimap');if(mini){mini.width=360;mini.height=80;let m=mini.getContext('2d');m.fillStyle='#cbbda5';m.fillRect(0,0,360,80);for(const cv of battle.covers){m.fillStyle=cv.owner==='player'?'#5e76a2':'#827866';m.fillRect(cv.x/5-2,cv.y/5-2,4,4)}for(const u of battle.units){m.fillStyle=u.side?'#a14f48':'#4a6fad';m.fillRect(u.x/5-2,u.y/5-2,4,4)}m.strokeStyle='#292724';m.lineWidth=2;m.strokeRect(camera/5,1,Math.min(360,visible/5),78)}}
function loop(t){if(!battle||view!=='battle'||battle.paused)return;let dt=Math.min(.05,(t-last)/1000||0);last=t;battle.step(dt*speed);updateHud();draw();if(battle.result){endBattle();return}raf=requestAnimationFrame(loop)}
function endBattle(){if(settled)return;settled=true;const r=reward(p,battle);const saved=save();view='result';app.innerHTML=`<main class="shell"><div class="result"><div class="result-icon">${r.win?'⚑':'✕'}</div><h1>${r.win?'战斗胜利':'战斗失利'}</h1><p>获得 ${r.gold} 金币 · ${r.xp} 经验${r.materials?' · '+r.materials+' 营材':''}${r.spirit?' · '+r.spirit+' 灵材':''}${r.first?' · 首次收复奖励已计入':''}${r.item?' · '+(r.item==='medkit'?'治疗包':'补给箱')+' ×1':''}</p><p>${saved?'每次战斗都能积累成长，回军营提升后再来。':'本次奖励尚未保存，可在设置中导出当前进度。'}</p><div>${btn('再战一次','retry','primary')}${btn('军营 / 发展','growth')}${btn('选择关卡','levels')}${btn('返回营地','home')}</div></div></main>`}
app.addEventListener('click',e=>{let b=e.target.closest('button');if(!b||b.disabled)return;if(b.dataset.action==='reload-save'){location.reload();return}if(b.dataset.action==='export-raw'){const blob=new Blob([JSON.stringify(bootFailure?.rawBackup||{},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='小兵原始存档保护备份.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return}if(bootFailure)return;if(b.dataset.level){briefing(+b.dataset.level);return}if(b.dataset.loadout!==undefined){let i=+b.dataset.loadout;if(!unitAvailable(p,i))return;const next=structuredClone(p);if(next.loadout.includes(i)){if(next.loadout.length>1)next.loadout=next.loadout.filter(x=>x!==i)}else if(next.loadout.length<3)next.loadout.push(i);else {next.loadout.shift();next.loadout.push(i)}if(store.save(next))p=next;else alert('编队未保存：'+store.status);briefing(chosen);return}if(b.dataset.branch){let key=b.dataset.branch;if(learnBranch(p,key)){save();render()}return}if(b.dataset.item){let k=b.dataset.item;if(battle.useItem(k)){p.items[k]--;battle.profile.items[k]--;battle.usedItems[k]--;save()}updateHud();return}if(b.dataset.unit!==undefined){let i=+b.dataset.unit;if(view==='deploy'){selectedType=i;setDeployMode('units')}else if(view==='battle'){battle.spawn(i,0,spawnY);updateHud()}return}let a=b.dataset.action;if(a==='toggle-sound'){sound.setEnabled(!sound.enabled);render();return}if(a)sound.play('click');if(['home','levels','growth','settings'].includes(a)){view=a;render()}else if(a==='mode-units'){setDeployMode('units')}else if(a==='mode-cover'){setDeployMode('cover')}else if(a==='rotate'){if(view==='deploy'&&deployMode==='cover'){stopCoverGesture?.();coverPlanner.rotate()}updateHud();draw()}else if(a==='confirm-cover'){if(view==='deploy'&&deployMode==='cover'){stopCoverGesture?.();coverPlanner.confirm()}updateHud();draw()}else if(a==='cancel-cover'){cancelCoverPreview();updateHud();draw()}else if(a==='undo-cover'){if(view==='deploy')coverPlanner.undo();updateHud();draw()}else if(a==='speed'){speed=speed===1?2:1;if(view==='settings')render();else b.textContent=speed+'×'}else if(a==='export'||a==='export-rescue'){const exported=a==='export-rescue'?readRestoreBackup(store):p;if(!exported)return;const blob=new Blob([JSON.stringify(exported,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=exported===p?'小兵存档.json':'小兵恢复前备份.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}else if(a==='deploy'||a==='retry')startDeploy();else if(a==='fight'&&placed===3&&!coverPlanner?.draft){cancelCoverPreview();view='battle';battle.paused=false;last=performance.now();updateHud();raf=requestAnimationFrame(loop)}else if(a==='pause'&&battle){battle.paused=!battle.paused;b.textContent=battle.paused?'继续':'暂停';if(battle.paused)cancelAnimationFrame(raf);if(!battle.paused&&view==='battle'){last=performance.now();raf=requestAnimationFrame(loop)}}else if(a==='retreat'){if(confirm('撤退将结束本次战斗，确定返回选关？')){view='levels';render()}}});app.addEventListener('change',async e=>{if(e.target.id!=='import-save'||!e.target.files[0])return;try{const data=JSON.parse(await e.target.files[0].text());if(!validate(data))throw Error('存档格式无效');if(confirm('导入将覆盖当前本地进度，确定继续？')){const candidate=normalizeProfile(data);candidate.revision=Math.max(candidate.revision,p?.revision||0);const restored=importRegionProfile(store,candidate,{normalize:normalizeProfile,validate});if(!restored.ok){if(store.blocked){bootFailure=restored;render()}throw restored.error}p=restored.profile;bootFailure=null;render()}}catch(err){alert('导入失败：'+err.message)}});render();
