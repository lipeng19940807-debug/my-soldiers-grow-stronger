import {worldHud,mapNumber} from './expedition-world-ui.js';
import {drawTreeIcon} from './tree-art.js';
import {TREE_BY_ID} from './tree-data.js';
import {reuseFormationDraft} from './formation-draft.js';
import {encounterSite,encounterUsesTactics} from './field-siege.js';
import {commandSquad,toggleFullAssault,restoreOrders} from './field-command.js';
import {bindCommandScroll,hitFriendlySquad} from './expedition-command-ui.js';
import {autoFormation,formationCount,formationRemaining,formationTotal,updateFormationNumbers,patchFormation} from './expedition-formation-ui.js';
import {bindFormationInput} from './expedition-formation-input.js';
import {savedBattleReport} from './expedition-report.js';
import {WIDE_FIELD,WIDE_FIELD_ZOOM,battlefieldSiteLayout,fieldHomeZoom,fieldHomeY} from './field-geometry.js';
import {normalizeSquadOrder,pickOrderPreset} from './field-power.js';
import {dayClock,dailyPrediction,clockStatus,signed,endCurrentDay,endDayRestriction} from './expedition-clock.js';
import {regionDefinition,regionState} from './regions/registry.js';
import {regionNames,routeLabel,expeditionMapProgress,regionTravelMarkup} from './expedition-regional-ui.js';
import {drawDesert} from './region-desert-art.js';
import {drawNorth} from './region-north-art.js';
import {frontierBriefingMarkup} from './frontier-briefing.js';
import {briefingMarkup,campMarkup,resultMarkup,expeditionGoal,resourceIcon} from './expedition-panels.js';
import {sprite} from './expedition-assets.js';
import {battleMarkup,updateBattleHud} from './expedition-battle-ui.js';
import {createFieldCamera,bindFieldCamera} from './field-camera.js';
import {fieldProjection,drawField} from './expedition-battle-art.js';
import {drawFieldMap} from './expedition-field-map.js';
import {armyMarkup} from './expedition-army-ui.js';
import {unitPortrait,formationPortrait} from './expedition-assets.js';
import {UNITS,unitAvailable,unitDisplayName} from './game.js';
import {activeRegion,activePosition,activeCamp,atSupply,travelRegion,regionTravelOptions,WORLD,CAMP,FRONTIER,frontierStatus,dismissReserve,encounterArmy,normalizeExpeditionProfile,armySummary,resourceSummary,getWorldEntities,getFog,trainingCost,unitUpgradeCost,skillUpgradeCost,productionCost,recruitTraining,recruitMerc,changeFormation,upgradeUnit,upgradeSkill,buildProduction,recoverSquad,createWorldStepper,expeditionCheckpoint,interact,settleEncounter} from './expedition.js';
import {productionPositions} from './map-camp-art.js';
import {drawWorld,worldTransform,armyPortrait} from './expedition-art.js';
import {FieldBattle,fieldAbility} from './field-battle.js';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const button=(label,action,extra='')=>`<button data-exp="${action}" ${extra}>${label}</button>`;
const number=n=>Number(n||0).toLocaleString('zh-CN');
const worldPainters={valley:drawWorld,north:drawNorth,desert:drawDesert};
const BATTLE_SPEEDS=[1,1.5,2,3];
export function mountExpedition(app,{getProfile,commit,onGrowth,onSettings,onFrameStats,sound,initialMode='world'}={}){
 const rawProfile=getProfile();let p=normalizeExpeditionProfile(rawProfile),mode=initialMode==='world'&&!rawProfile.expedition?'briefing':initialMode,paused=false,overview=false,target=null,near=null,modal=null,receipt=null,clockHelp=false,lastDayResult='',dismissRequest=null,lastReport=savedBattleReport(p),battle=null,fieldTransform=null,lastTime=0,accum=0,saveClock=0,hudClock=0,raf=0,alive=true,blocked=false,failedCandidate=null,toastText='',toastUntil=0,selectedArmy=0,recruitCount=1,frontierRepeatTier=1,formation=null,savedLabel='本地进度',keys=new Set(),stick={x:0,y:0},stickId=null,stickOwner=null;
 const fieldCamera=createFieldCamera(WIDE_FIELD,WIDE_FIELD_ZOOM);let fieldInput=null,formationInput=null,battleSpeedIndex=0,selectedSquad=null,squadsCollapsed=false,resetCommandDrag=null;
 const stepWorld=createWorldStepper();
 let incomePulse=null,buildingFocus=null,hoverFocus=null;
 const closeDistance=()=>atSupply(p);
 function toast(text){toastText=text;toastUntil=performance.now()+(mode==='battle'?1500:3800);const el=app.querySelector('.exp-toast');if(el)el.textContent=text}
 function persist(candidate=p){
  let out,checkpoint;
  try{
   const check=expeditionCheckpoint(candidate);
   checkpoint=check.profile;
   out=check.ok?commit(checkpoint):check;
  }catch(error){out={ok:false,message:error?.message||'存储暂不可用'}}
  if(!out?.ok){
   blocked=true;failedCandidate=candidate;sound?.play('error');
   toast('保存失败：'+(out?.message||'请导出当前进度'));showSaveBlock();return false;
  }
  p=checkpoint;blocked=false;failedCandidate=null;saveClock=0;
  app.querySelector('.exp-block')?.remove();savedLabel='已保存';return true;
 }
 function transact(r,{rerender=true}={}){if(!r?.ok){sound?.play('error');toast(r?.message||'操作未完成');return false}if(r.receipt)receipt=r.receipt;if(!persist(r.profile))return false;if(!r.encounter&&!r.event)sound?.play(r.receipt?'reward':'confirm');if(r.encounter){openBattle();return true}toast(r.message);if(r.event){modal=r.event;render();return true}if(rerender)render();return true}
 function openBattle(){
  const encounter=p.expedition.pendingEncounter;
  if(!encounter)return;
  mode='deploy';squadsCollapsed=false;battleSpeedIndex=0;selectedSquad=null;modal=null;target=null;
  releaseInput();
  const site=encounterSite(encounter);
  battle=new FieldBattle({
   ...WIDE_FIELD,player:encounter.army,enemy:encounterArmy(encounter),profile:p,
   playerCap:WORLD.fieldCap,enemyCap:WORLD.fieldCap,scenicField:true,site,enemyTactics:encounterUsesTactics(encounter),
   terrain:['plain','forest','bridge'].includes(encounter.terrain)?encounter.terrain:'plain',seed:encounter.seed,
  });
  resetFormationCamera();
  battle.arrangeEnemySquads();
  formation={slots:autoFormation(battle),previous:reuseFormationDraft(encounter,p.expedition.formationDraft,battle),type:battle.original[0].find(r=>r.count>0)?.type,edit:null,move:false,cover:false};
  render();
 }
 function resetFormationCamera(){
  Object.assign(fieldCamera,createFieldCamera(battle,fieldHomeZoom(battle)),{y:fieldHomeY(battle)});
 }
 const canArrange=()=>alive&&mode==='deploy'&&!formation.cover&&!paused&&!blocked&&!document.hidden;
 function resizeFormation(value,{keepInput=false}={}){
  const group=formation.slots[formation.edit];
  if(!group)return;
  const row=battle.original[0].find(r=>r.type===group.type);
  const max=group.count+formationRemaining(row,battle,formation.slots);
  if(Number.isFinite(value))group.count=Math.max(1,Math.min(max,Math.floor(value)));
  updateFormationNumbers(app,battle,formation,{keepInput});
 }
 function placeFormationType(type,index){
  const row=battle.original[0].find(r=>r.type===type&&r.count>0);
  if(!row){toast('请先从底部选一个兵种');return false}
  const capacity=battle.playerCap-formationTotal(formation.slots);
  if(!capacity){toast('首发已满，先减少其他小队人数');return false}
  const remaining=row.count-formationCount(formation.slots,type);
  if(!remaining){toast('此兵种已全部上阵，可将其中一队减半再分队');return false}
  formation.slots[index]={type,count:Math.min(20,remaining,capacity)};
  return true;
 }
 function commitFormationCount(){
  const input=app.querySelector('[data-formation-count]');
  if(input)resizeFormation(input.valueAsNumber);
 }
 function swapFormation(from,to){
  const {slots}=formation;
  [slots[from],slots[to]]=[slots[to],slots[from]];
  for(const group of slots){
   if(group?.order?.kind!=='escort')continue;
   if(group.order.targetSlot===from)group.order={...group.order,targetSlot:to};
   else if(group.order.targetSlot===to)group.order={...group.order,targetSlot:from};
  }
 }
 function focusFormationCell(index){
  app.querySelector(`[data-slot="${index}"]`)?.focus?.({preventScroll:true});
 }
 function selectFormationCell(index,keyboard){
  const {slots,type,edit,move}=formation;
  if(!canArrange())return;
  if(slots[edit]&&(move||!slots[index]))swapFormation(edit,index);
  else if(!slots[index]&&!placeFormationType(type,index))return;
  formation.type=slots[index].type;
  formation.edit=index;
  formation.move=false;
  render();
  if(keyboard)focusFormationCell(index);
 }
 function dropFormation({from,type,to}){
  if(!canArrange())return;
  commitFormationCount();
  if(from!==null)swapFormation(from,to);
  else if(!placeFormationType(type,to))return;
  formation.type=formation.slots[to].type;
  formation.edit=to;
  formation.move=false;
  render();
 }

 function leaveTo(fn){if(persist()){dispose();fn()}}

 function showSaveBlock(){if(!blocked)return;releaseInput();if(app.querySelector('.exp-block'))return;const el=document.createElement('section');el.className='exp-block';el.setAttribute('role','alertdialog');el.setAttribute('aria-modal','true');el.innerHTML=`<h2>进度尚未保存</h2><p>游戏已暂停，未保存的进度仍保留在本页。请重试保存；若始终失败，先导出备份，再刷新进入设置导入。</p>${button('重试保存','retry-save')}${button('导出备份','export')}`;app.querySelector('.exp-game')?.append(el)}
 function shell(body){fieldInput?.dispose();fieldInput=null;formationInput?.dispose();formationInput=null;app.innerHTML=`<main class="exp-game" data-view="${mode}" data-squads-collapsed="${mode==='battle'&&squadsCollapsed}"><div class="exp-toast" role="status">${performance.now()<toastUntil&&!receipt&&!clockHelp?escape(toastText):''}</div>${body}</main>`;bind();showSaveBlock()}
 // A captured joystick is removed by every render. Browsers can send its
 // lostpointercapture to document after removal, so its own listener cannot
 // be responsible for unlocking the next joystick or map tap.
 function releaseInput(){hoverFocus=null;resetCommandDrag?.();fieldInput?.reset();formationInput?.reset();const id=stickId,owner=stickOwner;keys.clear();stick={x:0,y:0};stickId=null;stickOwner=null;if(owner){const knob=owner.querySelector('span');if(knob)knob.style.transform='';try{if(id!==null&&owner.hasPointerCapture(id))owner.releasePointerCapture(id)}catch{/* The WebView may already have cancelled this pointer. */}}}
 let renderedDeployment=null;
 function paintBattleRoster(){
  app.querySelectorAll('[data-formation-portrait]').forEach(c=>{
    const t=Number(c.dataset.formationPortrait);
    if(t<3||t>=14)formationPortrait(c,t);else armyPortrait(c,t);
   });
 }
 function render(){
  if(!alive)return;
  if(mode==='deploy'&&renderedDeployment===battle){
   const action=app.ownerDocument.activeElement?.dataset.exp;
   releaseInput();
   patchFormation(app,battle,formation,button);
   bindFormationCount();
   if(action&&action!=='formation-cell'&&action!=='formation-type'){
    app.querySelector(`[data-exp="${action}"]`)?.focus?.({preventScroll:true});
   }
   updateHud();
   return;
  }
  renderedDeployment=null;
  releaseInput();fieldTransform=null;near=null;
  if(mode==='briefing'){shell(briefingMarkup(p));paintCamp();return}
  if(mode==='world'){shell(worldHud(activeRegion(p),overview,paused)+(clockHelp?clockHelpMarkup():modal?eventMarkup():receipt?receiptMarkup():''));updateHud();app.querySelectorAll('[data-intel-portrait]').forEach(c=>{const t=+c.dataset.intelPortrait;if(t<3||t>=14)unitPortrait(c,t);else armyPortrait(c,t)});return}
  if(mode==='army'){shell(armyMarkup(p,selectedArmy,closeDistance(),recruitCount)+(dismissRequest?dismissMarkup():''));app.querySelectorAll('[data-army-portrait]').forEach(c=>{const t=+c.dataset.armyPortrait;if(t<3||t>=14)unitPortrait(c,t);else armyPortrait(c,t)});return}
  if(mode==='camp'){
   shell(campMarkup(p));
   app.querySelectorAll('[data-camp-building]').forEach(canvas=>drawTreeIcon(canvas,TREE_BY_ID.get(canvas.dataset.campBuilding)));
   return;
  }
  if(mode==='deploy'||mode==='battle'){
   const rosterSelector=mode==='battle'?'.exp-command-roster':'.exp-form-roster';
   const rosterOffset=app.querySelector(rosterSelector)?.scrollLeft??0;
   shell(battleMarkup({battle,mode,paused,formation,squadsCollapsed,battleSpeed:BATTLE_SPEEDS[battleSpeedIndex],encounter:p.expedition.pendingEncounter}));
   const roster=app.querySelector(rosterSelector);
   if(roster)roster.scrollLeft=rosterOffset;
   if(mode==='deploy'||!squadsCollapsed)paintBattleRoster();
   if(mode==='deploy')renderedDeployment=battle;
   updateHud();return}
  if(mode==='result'){
   shell(resultMarkup(p,lastReport));
   const portrait=app.querySelector('[data-report-portrait]');
   if(portrait)unitPortrait(portrait,Number(portrait.dataset.reportPortrait));
   return;
  }
 }

 function visitCamp(){
  modal=null;
  if(closeDistance()){
   target=null;
   if(transact(interact(p,'camp','camp'))){mode='camp';render()}
  }else{
   mode='world';const camp=activeCamp(p);target={x:camp.x,y:camp.y};
   toast(activeRegion(p)==='valley'?'沿道路返回河谷营地，过河请走石桥':'返回最近的连通补给点');render();
  }
 }
 function reportDay(d,profile){
  incomePulse={food:d.foodIncome,gold:d.goldIncome,started:performance.now()};
  lastDayResult=`第 ${d.day} 日已到 · 粮 ${signed(d.foodDelta)} / 金 ${signed(d.goldDelta)}`+(d.message.startsWith('军饷不足')?' · 军饷不足，士兵保留':profile.expedition.food===0?' · 粮尽减速':'')}
 function clockHelpMarkup(){const c=dayClock(p),n=dailyPrediction(p),restriction=endDayRestriction(p);return `<div class="exp-modal-back ui-modal-backdrop"><section class="exp-modal ui-modal exp-clock-help" role="dialog" aria-modal="true"><button class="ui-close" data-exp="clock-close" aria-label="返回地图">×</button><h2>日结预告</h2><p>第 ${c.day} 日 · 日结剩余 ${c.remaining}。</p><p>地图探索累计 120 秒结算一天，暂停或离开地图会停止计时。</p><p>预计变化按当前兵力和建筑计算。</p><p>${restriction||`原地等待至下一次日结，预计粮 ${signed(n.food)} / 金 ${signed(n.gold)}。若遇敌会进入布阵。`}</p><div>${button('确认结束今日','confirm-end-day',`class="exp-primary" ${restriction?'disabled':''}`)}</div></section></div>`}
 function regionalEventMarkup(){
  const m=modal,id=activeRegion(p),engine=regionDefinition(id).engine,state=regionState(p.expedition);
  const outpost=m.kind==='outpost',owned=state.outposts.includes(m.id);
  const connected=engine.connectedOutposts(state).some(x=>x.id===m.id);
  const labels={repair:m.beaconRadius?'修复并点燃':'支付资源修复',fight:'迎战守军',retreat:'设为回撤点',claim:m.cost?'支付费用并领取':'收取物资',leave:'暂时绕行'};
  const cost=m.repairCost||m.cost||{};
  const action=m.beaconRadius?'点燃后永久揭开周边迷雾，并能发现该处巡逻动向。':'连通驿站后可就地付费训练或雇佣。';
  return `<div class="exp-modal-back ui-modal-backdrop"><section class="exp-modal ui-modal exp-regional-event" role="dialog" aria-modal="true" aria-labelledby="regional-event-title">
   <button class="ui-close" data-exp="event-close" aria-label="关闭">×</button><small>${regionNames[id]}${outpost?' · '+(connected?'已连通补给':owned?'已收复，尚未连通':'探索行动'):''}</small>
   <h2 id="regional-event-title">${escape(m.name)}</h2>
   <p>${outpost?action:'所得物资按实际结算。'}</p>
   ${m.enemyCount&&!owned&&outpost?`<p>守军 ${m.enemyCount} 人 · ${m.difficulty} 级。修复可避开战斗，迎战胜利可获得守军物资。</p>`:''}
   ${!owned&&Object.keys(cost).length?`<p>${outpost?'修复费用':'交易费用'} · ${Object.entries(cost).map(([key,value])=>resourceName(key)+' '+value).join(' · ')}</p>`:''}
   <div>${m.choices.map(choice=>button(labels[choice]||choice,'event-choice',`data-choice="${choice}" ${choice==='retreat'&&!connected?'disabled':''}`)).join('')}
   ${connected&&outpost?button('前线补兵','camp','class="exp-primary"'):''}</div></section></div>`;
 }
 function paintCamp(){const canvas=app.querySelector('[data-camp-art]');if(!canvas)return;let tries=0;const paint=()=>{if(!canvas.isConnected)return;const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(devicePixelRatio||1,2);canvas.width=w*ratio;canvas.height=h*ratio;const c=canvas.getContext('2d');c.scale(ratio,ratio);const size=Math.min(w,h);if(!sprite(c,3,(w-size)/2,(h-size)/2,size,size)&&tries++<120)requestAnimationFrame(paint)};paint()}
 function dismissMarkup(){return `<div class="exp-modal-back ui-modal-backdrop"><section class="exp-modal ui-modal" role="dialog" aria-modal="true"><button class="ui-close" data-exp="dismiss-cancel" aria-label="取消遣散">×</button><small>仅影响留营库存 · 不返还资源</small><h2>遣散 ${dismissRequest.count} 名${escape(unitDisplayName(p,dismissRequest.type))}？</h2><p>出征队伍不变。释放人口容量，之后若再需要该兵种，必须重新花费资源训练。</p><div>${button('取消','dismiss-cancel')}${button('确认遣散','dismiss-confirm')}</div></section></div>`}
 function resourceName(k){return {food:'粮食',gold:'金币',materials:'营材',spirit:'灵材',xp:'经验'}[k]||k}
 function receiptMarkup(){const entries=Object.entries(receipt.loot).filter(([,n])=>n>0),spent=Object.entries(receipt.loot).filter(([,n])=>n<0);return `<div class="exp-modal-back ui-modal-backdrop"><section class="exp-modal ui-modal exp-receipt" role="dialog" aria-modal="true" aria-labelledby="receipt-title"><button class="ui-close" data-exp="close-receipt" aria-label="关闭回执">×</button><small>${escape(receipt.name)} · 本次获得</small><h2 id="receipt-title">${entries.length?'物资已入库':'物资已达上限'}</h2><div class="exp-loot-grid">${entries.map(([k,n])=>`<article>${resourceIcon(k)}<span>${resourceName(k)}</span><strong>+${number(n)}</strong><small>现有 ${number(receipt.totals[k])}</small></article>`).join('')||'<p>本次未增加物资。现有资源已满，不会显示未实际获得的奖励。</p>'}</div>${spent.length?`<p>本次花费：${spent.map(([k,n])=>(k==='gold'?'金币':'粮食')+' '+number(-n)).join(' · ')}</p>`:''}<p class="exp-receipt-saved">✓ 已保存 · 无需再次领取</p><div>${button('继续探索','close-receipt','class="exp-primary"')}</div></section></div>`}
 function eventMarkup(){if(modal.eventType==='region-travel')return regionTravelMarkup(activeRegion(p),regionTravelOptions(p));
 if(/^(north|desert)-(outpost|event)$/.test(modal.eventType))return regionalEventMarkup();if(modal.eventType==='frontier')return frontierBriefingMarkup(p,modal,frontierRepeatTier);const labels={claim:'收取物资',trade:'20 金换 40 粮',fight:'迎战',repeat:'重战所选阶',leave:'暂时绕行'};return `<div class="exp-modal-back ui-modal-backdrop"><section class="exp-modal ui-modal" role="dialog" aria-modal="true"><button class="ui-close" data-exp="event-close" aria-label="关闭">×</button><small>${modal.eventType==='frontier'?'地图后续战场 · 真实有限军队':'探索奇遇'}</small><h2>${escape(modal.name)}</h2>${modal.eventType==='frontier'?`<div class="exp-frontier-preview"><p>敌军 ${modal.enemyCount} 人 · 等级 ${modal.difficulty} · ${ {plain:'平原',forest:'林地',bridge:'石桥'}[modal.terrain]}</p><p>当前出征 ${armySummary(p).deployed} 人。每方在场最多 ${WORLD.fieldCap}，其余为有限后备。</p><p>挑战本阶奖励：${modal.loot.gold} 金 · ${modal.loot.food} 粮 · ${modal.loot.materials} 营材 · ${modal.loot.spirit} 灵材</p><p>胜利开放兵种等级上限 ${modal.nextLevelCap}。阵亡会损失库存，失败或撤退不升阶。</p></div>`:''}<p>${modal.eventType==='frontier'?'可选择较低的已胜战场恢复兵力，不会继续升阶。':modal.eventType==='merchant'?'一支行商队愿意出售粮食。':modal.eventType==='ambush'?'遗迹中有敌军活动，是否靠近调查？':'你的小队发现了一批遗落物资。'}</p>${modal.eventType==='frontier'&&modal.wins>0?`<label class="exp-repeat-tier">重战难度 <select data-frontier-tier aria-label="选择已胜战场">${Array.from({length:Math.min(8,modal.wins)},(_,i)=>`<option value="${i+1}" ${i+1===frontierRepeatTier?'selected':''}>${i+1}阶 · ${FRONTIER[i].enemyCount}人 · ${frontierStatus(p,{repeat:true,tier:i+1}).loot.gold}金</option>`).join('')}</select></label>`:''}<div>${modal.choices.map(c=>button(modal.eventType==='frontier'&&c==='fight'?'挑战本阶':labels[c]||c,'event-choice',`data-choice="${c}"`)).join('')}</div></section></div>`}
 function setText(selector,value){const e=app.querySelector(selector);if(e&&e.textContent!==value)e.textContent=value}
 function updateHud(){if(mode==='world'){const c=dayClock(p),n=dailyPrediction(p);setText('#exp-time',c.remaining);const bar=app.querySelector('#exp-day-progress');if(bar){bar.value=c.elapsed;bar.setAttribute('value',c.elapsed);bar.setAttribute('aria-valuetext','当天已过 '+Math.floor(c.percent)+'%')}setText('#exp-clock-status',clockStatus({hidden:document.hidden,blocked,paused,modal:modal||clockHelp,receipt,mode,pendingEncounter:p.expedition.pendingEncounter}));setText('#exp-day-preview',`预计粮 ${signed(n.food)} / 金 ${signed(n.gold)}`);setText('#exp-day-result',lastDayResult);const goal=expeditionGoal(p);setText('#exp-goal',goal.title);setText('#exp-goal-detail',goal.detail);const s=resourceSummary(p);app.querySelector('#exp-day').textContent=`第 ${mapNumber(s.day)} 日`;app.querySelector('#exp-food').textContent=`粮 ${mapNumber(s.food)} (${signed(n.food)})`;app.querySelector('#exp-gold').textContent=`金 ${mapNumber(s.gold)}`;app.querySelector('#exp-army').textContent=`兵 ${s.deployed}`;setText('#exp-progress',expeditionMapProgress(p));const dock=app.querySelector('#exp-near'),entity=getWorldEntities(p).filter(e=>e.visible&&(e.kind!=='patrol'||e.convoy&&e.alive)&&(e.kind==='outpost'||!e.cleared)&&!e.claimed).sort((a,b)=>Math.hypot(a.x-activePosition(p).x,a.y-activePosition(p).y)-Math.hypot(b.x-activePosition(p).x,b.y-activePosition(p).y))[0];near=entity&&Math.hypot(entity.x-activePosition(p).x,entity.y-activePosition(p).y)<90?entity:null;const markup=near?button((near.kind==='exit'?routeLabel(activeRegion(p),near.to??'valley'):near.kind==='outpost'?'查看 '+escape(near.name):near.kind==='camp'?'进入营地':near.kind==='frontier'?`边境远征 · ${near.tier}阶`:(near.kind==='fort'||near.convoy)?`进攻 ${escape(near.name)} · ${near.enemyCount} 人 · ${near.difficulty}级`:`调查 ${escape(near.name)}`),'interact'):'';if(dock.dataset.markup!==markup){dock.innerHTML=markup;dock.dataset.markup=markup}app.querySelector('#exp-save').textContent=(blocked?'保存失败，已暂停':savedLabel)+' · '+(paused?'已暂停':'离线不扣粮')}
  else if(battle&&(mode==='battle'||mode==='deploy'))updateBattleHud(app,battle,{mode,paused,formation,selected:selectedSquad});
 }
 function finishBattle(){const s=battle.summary({tactics:true}),id=p.expedition.pendingEncounter.id,r=settleEncounter(p,{id,result:s.result==='lose'?'loss':s.result,survivors:s.survivors,formation:formation.slots,participatingTypes:[...battle.participatingTypes],tactics:{controlledObjectives:s.controlledObjectives,zeroLossSquads:s.zeroLossSquads}});if(!r.ok){toast(r.message);blocked=true;return}lastReport=savedBattleReport(r.profile);if(!persist(r.profile))return;sound?.play(s.result==='win'?'win':'loss');mode='result';const loot=r.loot||{};toastText=r.message+(s.result==='win'?` · +${loot.gold||0} 金币 / +${loot.food||0} 粮食 / +${loot.materials||0} 营材 / +${loot.spirit||0} 灵材`:'');render()}
 function chooseRegion(to){
  const route=regionTravelOptions(p).find(edge=>edge.to===to);
  if(!route||!route.unlocked){if(route)toast(route.locked);return;}
  mode='world';modal=null;target=null;
  if(route.nearby){transact(travelRegion(p,to));return;}
  target={x:route.exit.x,y:route.exit.y};paused=false;toast(route.distant);render();
 }
 function act(e){const el=e.target.closest('[data-exp]');if(!alive||!el||!el.isConnected||el.disabled)return;const a=el.dataset.exp,t=+el.dataset.type;if(blocked&&!['retry-save','export'].includes(a))return;if(receipt&&!blocked&&a!=='close-receipt')return;if(clockHelp&&!['clock-close','confirm-end-day'].includes(a))return;if(dismissRequest&&!['dismiss-cancel','dismiss-confirm'].includes(a))return;
 switch(a){
 case 'recruit-quantity':{
  const value=Number(el.dataset.count);
  if([1,10,50,100].includes(value)){recruitCount=value;render()}
  break;
 }
 case 'command-toggle':{
  if(mode!=='battle')return;
  squadsCollapsed=!squadsCollapsed;
  app.querySelector('.exp-game').dataset.squadsCollapsed=String(squadsCollapsed);
  app.querySelector('.exp-command-row').hidden=squadsCollapsed;
  if(!squadsCollapsed)paintBattleRoster();
  el.setAttribute('aria-expanded',String(!squadsCollapsed));
  el.textContent=squadsCollapsed?'小队 ▴':'小队 ▾';
  break;
 }
 case 'command-select':
  if(mode!=='battle'||paused||battle.fullAssault)return;
  selectedSquad=Number(el.dataset.commandSlot);
  toast('点己方半场守线，点敌方半场突击，点友队护卫');
  updateHud();break;
 case 'command-all':
  selectedSquad=null;toast(battle.fullAssault?'全军正在总攻':'点地集结自由小队');updateHud();break;
 case 'command-reset':
  if(mode!=='battle'||paused)return;
  if(selectedSquad===null&&battle.rally){battle.rally=null;toast('已解除集结')}
  else if(restoreOrders(battle,selectedSquad))toast(selectedSquad===null?'全军已恢复战前指令':'本队已恢复战前指令');
  else toast('护卫关系冲突，可选择全军复位');
  updateHud();break;
 case 'command-assault':
  if(mode!=='battle'||paused)return;
  toggleFullAssault(battle);selectedSquad=null;
  toast(battle.fullAssault?'全军总攻':'已结束总攻，恢复各队指令');updateHud();break;
 case 'battle-speed':
  if(mode!=='battle')return;
  battleSpeedIndex=(battleSpeedIndex+1)%BATTLE_SPEEDS.length;
  setText('[data-battle-speed]',BATTLE_SPEEDS[battleSpeedIndex]+'×');
  break;
 case 'region-menu':modal={eventType:'region-travel'};render();break;
 case 'regions': {
  const routes=regionTravelOptions(p);
  if(routes.length===1&&mode==='world'){chooseRegion(routes[0].to);break;}
  mode='world';target=null;modal={eventType:'region-travel'};render();break;
 }
 case 'region-travel-choice':chooseRegion(el.dataset.region);break;
 case 'event-close':case 'region-travel-close':modal=null;render();break;
 case 'research-target':
  if(mode==='result')leaveTo(()=>onGrowth({node:el.dataset.node,fromReport:true}));
  break;
 case'end-day':case'clock-help':clockHelp=true;render();break;case'clock-close':clockHelp=false;render();break;case'confirm-end-day':{if(!clockHelp||mode!=='world'||modal||receipt||document.hidden)return;clockHelp=false;releaseInput();target=null;lastTime=0;accum=0;const r=endCurrentDay(p);if(!r.ok){toast(r.message);render();break}if(r.daySettlement)reportDay(r.daySettlement,r.profile);if(!persist(r.profile))return;if(r.encounter)openBattle();else render();break}case'dismiss-preview':{const row=p.expedition.army[t];if(!row||!closeDistance())return;dismissRequest={type:t,count:row.trained+row.merc-row.deployed};render();break}case'dismiss-cancel':dismissRequest=null;render();break;case'dismiss-confirm':{const request=dismissRequest;dismissRequest=null;if(request)transact(dismissReserve(p,request.type,request.count));break}case'formation-all-sub':{const row=p.expedition.army[t];if(row)transact(changeFormation(p,t,-row.deployed));break}case'formation-all-add':{const row=p.expedition.army[t];if(row)transact(changeFormation(p,t,row.trained+row.merc-row.deployed));break}case'last-report':{const report=savedBattleReport(p);if(!report){toast('尚无可查看的已保存战报');return}lastReport=report;mode='result';render();break}case'briefing':mode='briefing';render();break;case'select-unit':selectedArmy=t;render();break;case'formation-one-add':transact(changeFormation(p,t,1));break;case'formation-one-sub':transact(changeFormation(p,t,-1));break;case'close-receipt':receipt=null;target=null;render();break;case'map':modal=null;mode='world';paused=false;render();break;case'frontier-prepare':if(!persist())return;modal=null;selectedArmy=armySummary(p).rows.filter(r=>r.deployed>0).sort((a,b)=>b.deployed-a.deployed)[0]?.type??selectedArmy;mode='army';render();break;case'army':if(!persist())return;mode='army';render();break;case'camp':visitCamp();break;case'growth-plots':leaveTo(()=>onGrowth({plots:true,fromCamp:true}));break;case'growth':leaveTo(onGrowth);break;case'settings':leaveTo(onSettings);break;case'pause':paused=!paused;if(paused)sound?.stop();keys.clear();stick={x:0,y:0};render();break;case'overview':overview=!overview;render();break;case'interact':if(!near)return;if(near.kind==='exit'){chooseRegion(near.to??'valley')}else if(near.kind==='camp'){mode='camp';transact(interact(p,'camp','camp'))}else transact(interact(p,near.kind,near.id));break;case'event-choice':{if(!modal)return;const id=modal.id,kind=modal.kind==='frontier'?'frontier':/^(north|desert)-(outpost|event)$/.test(modal.eventType)?modal.kind:'event';modal=null;transact(interact(p,kind,id,el.dataset.choice==='repeat'?'repeat-'+frontierRepeatTier:el.dataset.choice));break}case'train-batch':case'train':case'train-ten':case'merc':case'build-farm':case'build-shop':case'relief':if(!closeDistance()){toast('请先带队返回营地');return}if(a==='train'||a==='train-ten'||a==='train-batch')transact(recruitTraining(p,t,a==='train-batch'?recruitCount:a==='train-ten'?10:1));if(a==='merc')transact(recruitMerc(p,5));if(a==='build-farm')transact(buildProduction(p,'farm'));if(a==='build-shop')transact(buildProduction(p,'shop'));if(a==='relief')transact(recoverSquad(p));break;case'formation-add':{const r=p.expedition.army[t];if(r)transact(changeFormation(p,t,Math.min(5,r.trained+r.merc-r.deployed)));break}case'formation-sub':{const r=p.expedition.army[t];if(r)transact(changeFormation(p,t,-Math.min(5,r.deployed)));break}case'unit-upgrade':transact(upgradeUnit(p,t));break;case'skill-upgrade':transact(upgradeSkill(p,t));break;case 'formation-type': {
  commitFormationCount();
  resetFormationCamera();
  formation.type=t;formation.edit=null;formation.move=false;formation.cover=false;
  render();
  if(e.detail===0)app.querySelector(`[data-exp="formation-type"][data-type="${t}"]`)?.focus?.({preventScroll:true});
  break;
 }
 case 'formation-cell':commitFormationCount();selectFormationCell(Number(el.dataset.slot),e.detail===0);break;
 case 'formation-reuse':
  formation.slots=structuredClone(formation.previous);
  formation.previous=null;formation.edit=null;formation.move=false;formation.cover=false;
  formation.type=formation.slots.find(Boolean).type;
  resetFormationCamera();render();break;
 case 'formation-clear':case 'formation-auto':resetFormationCamera();formation.slots=a==='formation-clear'?Array(9).fill(null):autoFormation(battle);formation.edit=null;formation.move=false;formation.cover=false;render();break;
 case 'formation-cover':commitFormationCount();resetFormationCamera();formation.cover=!formation.cover;formation.edit=null;formation.move=false;render();break;
 case 'formation-move': {
  commitFormationCount();
  const index=formation.edit;
  formation.move=!formation.move;
  render();
  if(e.detail===0)focusFormationCell(index);
  break;
 }
 case 'formation-remove': {
  const index=formation.edit;
  formation.slots[index]=null;formation.edit=null;formation.move=false;
  let cleared=false;
  for(const group of formation.slots){
   if(group?.order?.kind==='escort'&&group.order.targetSlot===index){group.order=null;cleared=true}
  }
  if(cleared)toast('护卫对象已移除，对应小队恢复自由作战');
  render();
  if(e.detail===0)focusFormationCell(index);
  break;
 }
 case 'order-free':case 'order-hold':case 'order-intercept':case 'order-escort': {
  const index=formation.edit,group=formation.slots[index];
  if(!group)break;
  const kind=a.slice(6);
  const nextOrder=pickOrderPreset(battle,formation.slots,index,kind);
  if(kind==='escort'&&!nextOrder){toast('需要先布置另一支友方小队才能设置护卫');break}
  group.order=nextOrder;
  render();
  break;
 }
 case 'formation-close': {
  commitFormationCount();
  const index=formation.edit;
  formation.edit=null;formation.move=false;
  render();
  if(e.detail===0)focusFormationCell(index);
  break;
 }
 case 'formation-minus':case 'formation-plus':case 'formation-half':case 'formation-max':{
  const input=app.querySelector('[data-formation-count]');
  commitFormationCount();
  const count=formation.slots[formation.edit].count;
  const adjustment={ 'formation-minus':count-1,'formation-plus':count+1,'formation-half':Math.ceil(count/2),'formation-max':Number(input.max) };
  resizeFormation(adjustment[a]);
  break;
 }
 case 'undo-cover':battle.removeCover();updateHud();break;
 case 'start-battle':{
  commitFormationCount();
  if(!battle.deployFormation(formation.slots)){toast('请选择至少一个有效上阵小队');return}
  resetFormationCamera();battle.start();sound?.play('battleStart');mode='battle';paused=false;render();break;
 }
 case'skill-rally':if(battle.useSkill('rally'))sound?.play('rally');updateHud();break;case'skill-heal':if(battle.useSkill('heal'))sound?.play('heal');updateHud();break;case'retreat':battle.retreat();finishBattle();break;case'retry-save':if(persist(failedCandidate||p)){if(battle?.result){if(p.expedition.pendingEncounter)finishBattle();else{mode='result';toastText='战斗结算已恢复保存';render()}}else if(p.expedition.pendingEncounter)openBattle();else render()}break;case'export':{const blob=new Blob([JSON.stringify(failedCandidate||p)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='小兵远征备份.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);break}}}
 function bindFormationCount(){
 const countInput=app.querySelector('[data-formation-count]');
 if(countInput){
  const slot=formation.edit;
  const update=keepInput=>{
   if(canArrange()&&countInput.isConnected&&formation.edit===slot)resizeFormation(countInput.valueAsNumber,{keepInput});
  };
  countInput.addEventListener('input',()=>update(true));
  countInput.addEventListener('change',()=>update(false));
  countInput.addEventListener('blur',()=>update(false));
  countInput.addEventListener('keydown',e=>{
   if(e.key!=='Enter')return;
   e.preventDefault();
   update(false);
   countInput.blur();
  });
 }
 }
 function bind(){
 const commandRoster=app.querySelector('.exp-command-roster');
 resetCommandDrag=commandRoster?bindCommandScroll(commandRoster):null;
 const formationBoard=app.querySelector('.has-formation');
 if(formationBoard)formationInput=bindFormationInput(formationBoard,{enabled:canArrange,onDrop:dropFormation});
 bindFormationCount();
 app.querySelector('[data-frontier-tier]')?.addEventListener('change',e=>{frontierRepeatTier=Number(e.target.value);render()});app.querySelector('[data-recruit-count]')?.addEventListener('change',e=>{const n=Number(e.target.value);if([1,10,50,100].includes(n)){recruitCount=n;render()}});app.querySelector('.exp-game').addEventListener('click',act);const canvas=app.querySelector('.exp-world');
 function mapPointer(event){
  if(!alive||mode!=='world'||!canvas.isConnected||modal||clockHelp||receipt||blocked||stickId!==null)return null;
  const rect=canvas.getBoundingClientRect(),t=worldTransform(canvas,p,{overview});
  if(!Number.isFinite(t.scale)||t.scale<=0||!t.w||!t.h)return null;
  const point={x:Math.max(20,Math.min(1780,(event.clientX-rect.left)/t.scale+t.x)),y:Math.max(20,Math.min(1080,(event.clientY-rect.top)/t.scale+t.y))};
  if(activeRegion(p)==='valley'){
   for(const [kind,center] of Object.entries(productionPositions(CAMP))){
    if(p.expedition.production[kind]&&Math.abs(point.x-center.x)<40&&Math.abs(point.y-center.y)<32)return {point,id:kind,production:true};
   }
  }
  let nearest=null,bestDistance=1;
  for(const entity of getWorldEntities(p)){
   if(!entity.visible||entity.claimed||entity.kind==='patrol')continue;
   const distance=Math.hypot((entity.x-point.x)/40,(entity.y-13-point.y)/45);
   if(distance<=bestDistance){nearest=entity.id;bestDistance=distance}
  }
  return {point,id:nearest};
 }
 canvas?.addEventListener('pointermove',event=>{
  if(event.pointerType!=='mouse')return;
  const hit=mapPointer(event);
  hoverFocus=hit?.id?{id:hit.id,hover:true}:null;
  canvas.style.cursor=hoverFocus?'pointer':'';
 });
 canvas?.addEventListener('pointerleave',()=>{hoverFocus=null;canvas.style.cursor=''});
 canvas?.addEventListener('pointerup',event=>{
  const hit=mapPointer(event);
  if(!hit)return;
  hoverFocus=null;
  buildingFocus=hit.id?{id:hit.id,started:performance.now()}:null;
  if(hit.production){visitCamp();return}
  target=hit.point;
 });
 const joy=app.querySelector('.exp-joystick');if(joy){const update=e=>{const r=joy.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width*.36),dy=(e.clientY-r.top-r.height/2)/(r.height*.36),d=Math.max(1,Math.hypot(dx,dy));stick={x:dx/d,y:dy/d};joy.querySelector('span').style.transform=`translate(${stick.x*25}px,${stick.y*25}px)`;target=null};joy.addEventListener('pointerdown',e=>{if(!alive||mode!=='world'||!joy.isConnected||stickId!==null||modal||clockHelp||receipt||blocked||paused)return;e.preventDefault();stickId=e.pointerId;stickOwner=joy;try{joy.setPointerCapture(e.pointerId)}catch{releaseInput();return}update(e)});joy.addEventListener('pointermove',e=>{if(alive&&joy.isConnected&&stickOwner===joy&&stickId===e.pointerId){e.preventDefault();update(e)}});for(const name of ['pointerup','pointercancel','lostpointercapture'])joy.addEventListener(name,e=>{if(stickOwner===joy&&stickId===e.pointerId)releaseInput()})}
 const field=app.querySelector('.exp-field');if(field)fieldInput=bindFieldCamera(field,app,fieldCamera,{movable:mode==='battle',homeZoom:fieldHomeZoom(battle),base:()=>fieldProjection(field.clientWidth,field.clientHeight,battle,mode==='deploy'),enabled:()=>alive&&field.isConnected&&!blocked&&!document.hidden&&(mode==='battle'||mode==='deploy'&&(formation.cover||formation.edit!=null&&['hold','intercept'].includes(formation.slots[formation.edit]?.order?.kind))),onTap:({x,y},screen)=>{if(paused)return;if(mode==='deploy'){if(formation.cover){if(!battle.deployCover(x,y))toast('请在蓝色虚线区域放置，最多 3 处，彼此留出间隔')}else{const group=formation.slots[formation.edit];if(group?.order?.kind==='hold'){group.order=normalizeSquadOrder(battle,formation.slots,formation.edit,{kind:'hold',x,y,label:'定点'});render();return}if(group?.order?.kind==='intercept'){const lanes=battlefieldSiteLayout(battle).lanes;if(lanes.length){const nearest=lanes.slice().sort((a,b)=>Math.hypot(a.intercept.x-x,a.intercept.y-y)-Math.hypot(b.intercept.x-x,b.intercept.y-y))[0];group.order=normalizeSquadOrder(battle,formation.slots,formation.edit,{kind:'intercept',laneId:nearest.id,label:nearest.name});render();return}}}}else if(!battle.fullAssault){
   if(selectedSquad===null){battle.setRally(x,y);toast('自由小队集结')}
   else{
    const ally=hitFriendlySquad(fieldTransform?.friendlyHits,screen,selectedSquad);
    const order=commandSquad(battle,selectedSquad,{x,y},ally);
    toast(order?.kind==='escort'?`第${selectedSquad+1}队护卫${ally<9?'第'+(ally+1)+'队':unitDisplayName(p,ally-9)+'后备队'}`:order?.kind==='hold'?'本队定点守线':order?.kind==='advance'?'本队向目标突击':'指令无效，请重新选择小队');
   }
  }updateHud()}})}
 const down=e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','w','a','s','d'].includes(e.key)){if(alive&&mode==='world'&&!document.hidden&&!paused&&!blocked&&!modal&&!clockHelp&&!receipt){e.preventDefault();keys.add(e.key);target=null}}};const up=e=>keys.delete(e.key);const release=()=>{releaseInput();lastTime=0;accum=0};window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',release);document.addEventListener('visibilitychange',release);
 function loop(time){if(!alive)return;let stepMs=0,paintMs=0;const dt=Math.min(.05,lastTime?(time-lastTime)/1000:0);lastTime=time;const active=!document.hidden&&!paused&&!blocked&&!modal&&!clockHelp&&!receipt;if(mode==='world'){if(active){accum+=dt;if(accum>=1/120){const vx=(keys.has('d')||keys.has('ArrowRight')?1:0)-(keys.has('a')||keys.has('ArrowLeft')?1:0),vy=(keys.has('s')||keys.has('ArrowDown')?1:0)-(keys.has('w')||keys.has('ArrowUp')?1:0);const vector=stick.x||stick.y?stick:vx||vy?{x:vx,y:vy}:null;const started=onFrameStats?performance.now():0;const r=stepWorld(p,accum,{active:true,includeNearby:false,...(vector?{vector}:target?{target}:{})});if(onFrameStats)stepMs=performance.now()-started;
 const simulated=accum;accum=0;
 if(r.ok){
  p=r.profile;saveClock+=simulated;
  if(r.daySettlement){reportDay(r.daySettlement,p);updateHud()}
  if(r.encounter){if(persist())openBattle()}
  else{
   if(target&&Math.hypot(target.x-activePosition(p).x,target.y-activePosition(p).y)<6)target=null;
   if(r.daySettlement||saveClock>=5)persist();
  }
 }else{toast(r.message);blocked=true;showSaveBlock()}}}const canvas=app.querySelector('.exp-world');if(canvas){const started=onFrameStats?performance.now():0;worldPainters[activeRegion(p)](canvas,p,{time:active?time/1000:0,target,overview,incomePulse,focus:hoverFocus||buildingFocus});if(onFrameStats)paintMs=performance.now()-started}}
 else if(battle&&(mode==='battle'||mode==='deploy')){
  if(mode==='battle'&&active){
   const started=onFrameStats?performance.now():0;
   battle.advance(dt,BATTLE_SPEEDS[battleSpeedIndex]);
   const audioPriority={shatter:5,blast:4,charge:3,block:2,clash:1,volley:1};
   const audioBatch=battle.drainAudio?.().sort((a,b)=>(audioPriority[b.kind]||0)-(audioPriority[a.kind]||0)).slice(0,2)||[];
   for(const ev of audioBatch)sound?.playCombat?.(ev.kind,ev.intensity);
   if(battle.result&&!blocked)finishBattle();
   if(onFrameStats)stepMs=performance.now()-started;
  }
  const canvas=app.querySelector('.exp-field');
  if(canvas){
   const started=onFrameStats?performance.now():0;
   fieldTransform=drawField(canvas,battle,fieldCamera,mode==='deploy'?formation:null,selectedSquad);
   const map=app.querySelector('[data-field-map]');
   if(map)drawFieldMap(map,battle,fieldCamera);
   if(onFrameStats)paintMs=performance.now()-started;
  }
 }
 hudClock+=dt;if(hudClock>.2){hudClock=0;updateHud();const t=app.querySelector('.exp-toast');if(t)t.textContent=time<toastUntil&&!receipt&&!clockHelp?toastText:''}if(onFrameStats)onFrameStats({mode,stepMs,paintMs});raf=requestAnimationFrame(loop)}
 function dispose(){if(!alive)return;releaseInput();fieldInput?.dispose();fieldInput=null;formationInput?.dispose();formationInput=null;sound?.stop();alive=false;cancelAnimationFrame(raf);window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',release);document.removeEventListener('visibilitychange',release)}
 if(p.expedition.pendingEncounter)openBattle();else render();raf=requestAnimationFrame(loop);return dispose;
}
