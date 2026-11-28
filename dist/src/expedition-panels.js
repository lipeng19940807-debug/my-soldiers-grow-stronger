import {PLAYABLE_TREE_NODES} from './tree-data.js';
import {BATTLE_HONORS} from './expedition-honors.js';
import {formationSlotName} from './expedition-formation-ui.js';
import {expeditionCampEra} from './expedition-camp.js';
import {earnedVeteranMedals,VETERAN_XP_PERCENT} from './expedition-veterans.js';
import {expeditionResearchTarget,researchTargetStatus} from './expedition-research.js';
import {savedBattleReport} from './expedition-report.js';
import {UNITS} from './game.js';
import {CAMP_SLOTS,treeProgress} from './tree-progression.js';
import {dayClock,dailyPrediction,signed} from './expedition-clock.js';
import {DESERT} from './region-desert.js';
import {regionDefinition,regionState} from './regions/registry.js';
import {NORTH,connectedOutposts} from './region-north.js';
import {activeCamp,resourceSummary,armySummary,productionCost,productionLimit,WORLD,FORTS,EVENTS,trainingCost,unitUpgradeCost,skillUpgradeCost,frontierStatus} from './expedition.js';
const button=(t,a,extra='')=>'<button data-exp="'+a+'" '+extra+'>'+t+'</button>';
export const resourceIcon=k=>'<i aria-hidden="true" class="exp-resource-art resource-'+k+'"></i>';
const labels={gold:'金币',food:'粮食',materials:'营材',spirit:'灵材',xp:'指挥经验'};
export function expeditionGoal(p){
 const e=p.expedition,a=armySummary(p);
 if(!a.deployed)return {title:'先整编队伍，再出发探索',detail:a.total?'军队 → 将留营士兵编入队伍；当前没有出征士兵':'点「营地」返程领取基础援助，先从小股巡逻恢复资源'};
 const desert=regionState(e,'desert'),northWon=e.north?.forts.includes(NORTH.boss.id);
 if(e.currentRegion==='desert'){
  if(desert.forts.includes(DESERT.boss.id))return {title:'赤沙天关已攻克',detail:'可继续点燃烽火台、巡查剩余据点，或从西南入口返回北境。'};
  if(!desert.outposts.length)return {title:'点燃第一座烽火台',detail:'前往砂脊烽火台，修复或击败守军即可永久揭开周边迷雾。'};
  if(!desert.disruptedConvoys.length)return {title:'拦截赤沙辎重队',detail:'沿北侧辎重道查找粮车。截断后可获得物资，并减少天关守军。'};
  if(desert.forts.length<DESERT.forts.length)return {title:'拔除赤沙侧翼关寨',detail:'攻克盐脊关与灰炬寨可进一步削减天关守军。避开流沙行军更快。'};
  return {title:'攻克赤沙天关',detail:'先核对敌军与战损补给，再从坚地接近。流沙会拖慢冲锋。'};
 }
 if(northWon&&e.currentRegion==='north')return {title:'北境已打通 · 赤沙焦土开放',detail:'点「地区」选东北山口，抵达入口后可进入赤沙焦土。'};
 if(northWon&&(e.frontierWins??0)>=8)return {title:'两地征程已完成 · 赤沙焦土开放',detail:'从河谷山口进入北境，再经东北山口前往赤沙焦土。'};
 if(e.currentRegion==='north'){
  if(!connectedOutposts(e.north).length)return {title:'建立前线 · 连通第一处驿站',detail:'沿路调查驿站，可付费修复或迎战。连通后可就地付费补兵。'};
  return {title:'打通补给线 · 向山门推进',detail:'先清侧翼可减少山门守军。战斗失利后回撤至已连通营地。'};
 }
 if((e.frontierWins??0)>=8)return {title:'河谷远征已完成 · 边境八阶全胜',detail:'可重战积累资源、训练80级军队与完善成长树；可到山口点击「地区」探索北境驿路'};
 if(e.forts.length===FORTS.length){const f=frontierStatus(p);return {title:'河谷已平定 · 山口边境 '+f.tier+'阶',detail:a.deployed<f.enemyCount?'当前 '+a.deployed+' 人 / 敌军 '+f.enemyCount+' 人；先点「营地」返程补兵':'山口开启后续战场；先回营补损，再挑战或重战已胜阶'}};
 if(!e.events.length)return {title:'第一步 · 寻找荒野补给',detail:'向东找问号调查；收获后点「营地」返程，训练新兵'};
 if(!e.forts.length&&a.total<=24)return {title:'下一步 · 回营训练新兵',detail:'已找到补给。点「营地」自动返程，再打开军队按人数训练；这是建议，可自由探索'};
 if(!e.forts.length&&a.rows.every(r=>r.level<=1))return {title:'准备首战 · 提升兵种等级',detail:'军队页选择已有士兵，花金币提升一次等级；可跳过，先打游荡小队而非连续硬闯据点'};
 const next=FORTS.find(f=>!e.forts.includes(f.id));
 if(a.deployed<next.enemyCount)return {title:'兵力偏少 · 先探索与扩军',detail:next.name+'有 '+next.enemyCount+' 敌军 / '+next.difficulty+'级；先收补给、打小队，再回营训练'};
 return {title:'夺取据点 · 已占领 '+e.forts.length+'/'+FORTS.length,detail:next.name+'：'+next.enemyCount+'敌军 / '+next.difficulty+'级；阵亡会减员，战后回营补兵'};
}
export function briefingMarkup(p){if(p?.expedition?.currentRegion==='desert')return desertBriefing(p);if(p?.expedition?.currentRegion==='north')return northBriefing(p);return '<section class="exp-panel exp-briefing"><header class="exp-panel-head"><div><small>我的小兵越打越强</small><h1>踏出营地，探索河谷</h1></div></header><div class="exp-brief-layout"><div class="exp-brief-art"><canvas data-camp-art></canvas><p>一支小队，一段征程</p></div><div><ol class="exp-steps"><li><b>探索迷雾</b><span>拖动左下摇杆，或点击地图目的地。</span></li><li><b>发现奇遇</b><span>靠近物资、商人或遗迹，再点击调查。</span></li><li><b>攻占据点</b><span>先收补给、击败游荡小队，回营训练后再攻坚。</span></li></ol><details class="exp-brief-note"><summary>远征规则</summary><p>这是有限军队：阵亡会扣除人数。点「营地」自动返程，用战利品训练补兵并提升兵种等级。获得营材后，可进「成长」查看研究与兵种训练许可。战前放掩体、战中用鼓舞和治疗。不要连续硬闯据点；生产是额外收入，不必原地等待。</p></details>'+campaignMarkup(p)+'<div class="exp-brief-actions">'+button('出发探索','map','class="exp-primary"')+button('先去整编','army')+reportButton(p)+'</div></div></div></section>'}
function campIllustration(era){
 const art=new URL('../assets/expedition/camp-'+era.art+'.jpg',import.meta.url).href;
 return `<div class="ac-camp-hero" data-camp-era="${era.art}">
  <div class="ac-camp-art"><img src="${art}" alt="${era.landmark}" draggable="false">
   <div class="ac-camp-caption"><small>第 ${era.chapter+1} 章 · ${era.chapterName}</small><h2>${era.stage}</h2></div>
   ${era.recentBuildings.length?`<div class="ac-built-icons" aria-label="近期建成 ${era.recentBuildings.map(n=>n.name).join('、')}">${era.recentBuildings.map(n=>`<canvas data-camp-building="${n.id}" title="${n.name}" aria-hidden="true"></canvas>`).join('')}</div>`:''}
  </div>
  ${button('成长建筑 '+era.buildings+'/'+CAMP_SLOTS+' ›','growth-plots','class="exp-camp-buildings"')}
  <div class="exp-camp-era-actions ac-camp-actions">${button('整编军队','army','class="exp-primary"')}${button('成长树','growth')}</div>
 </div>`;
}
export function campMarkup(p){
 const s=resourceSummary(p),e=p.expedition,a=armySummary(p),era=expeditionCampEra(p);
 const clock=dayClock(p),net=dailyPrediction(p),hasReport=!!savedBattleReport(p);
 const region=regionDefinition(e.currentRegion??'valley'),outposts=region.engine?.connectedOutposts(regionState(e));
 const rows=[['farm','粮田','粮',s.foodIncome,s.foodUpkeep,net.food],['shop','商店','金',s.goldIncome,s.goldUpkeep,net.gold]];
 return `<section class="exp-panel exp-camp-redesign ac-page">
  <header class="exp-panel-head ac-head">${button('‹ 地图','map','aria-label="返回地图"')}<h1>${activeCamp(p).name}</h1>
   <div class="ac-wallet"><span>金 <b>${p.gold}</b></span><span>粮 <b>${e.food}</b></span></div>
   <span class="ac-clock" title="营地内时间暂停，回地图继续">第 ${clock.day} 日 · ${clock.remaining}</span></header>
  <div class="ac-camp-layout">${campIllustration(era)}
   <div class="ac-production">${outposts?`<article>${resourceIcon('farm')}
     <div><h2>前线补给</h2><p>${region.name} · 连通驿站</p><strong>${outposts.length} / ${region.engine.config.outposts.length} 处</strong></div>
     <div>${button('地区通路','regions')}</div></article>
    <article>${resourceIcon('shop')}<div><h2>远征军需</h2><p>河谷日结 · 粮 ${signed(net.food)} / 金 ${signed(net.gold)}</p><strong>兵种上限 Lv.${s.levelCap}</strong></div></article>`:rows.map(([kind,title,resource,income,cost,change])=>{
    const price=productionCost(p,kind),reason=e.production[kind]>=productionLimit(kind)?'已达上限':p.gold<price?'金币不足':'';
    return `<article>${resourceIcon(kind)}<div><h2>${title} <small>${e.production[kind]} 处</small></h2>
      <p>日产 +${income} · ${kind==='farm'?'日耗':'军饷'} ${cost}</p><strong>日净 ${signed(change)} ${resource}</strong></div>
     <div>${button((kind==='farm'?'开垦':'建造')+' · '+price+' 金','build-'+kind,reason?'disabled':'')}
       ${reason?`<small>${reason}</small>`:''}</div></article>`;
   }).join('')}
   <aside>${button('基础援助','relief',a.total>=WORLD.reliefArmy?'disabled title="兵力充足"':'title="补足至18人和最低36粮"')}
   ${button('最近战报','last-report',hasReport?'':'disabled title="尚无战报"')}${button('设置与存档','settings')}</aside>
   </div></div></section>`;
}
export function resultMarkup(p,report=savedBattleReport(p)){
 const e=p.expedition,result=e.lastSettlement?.result,region=report?.region||e.currentRegion;
 const status=result==='win'
  ?region==='desert'?(report?.targetId===DESERT.boss.id?'赤沙天关已攻克':'赤沙战斗胜利'):region==='north'?'北境战斗胜利':(e.frontierWins??0)>=8?'河谷远征完成':'战斗胜利'
  :result==='loss'?'战斗失利':'队伍已撤回营地';
 const metadata=[report?.targetId?reportTarget(report):'远征战报',report?.day?'第 '+report.day+' 日':'',result?'已保存':''].filter(Boolean).join(' · ');
 const details=report?`<details class="exp-report-details">
  <summary>详情</summary>
  <div class="exp-report-detail-body">
   ${reportGrowth(report)}${reportHonors(report.honors,true)}${reportVeterans(report,true)}${reportRows(report)}${reportAdvice(p,report)}
   ${status==='河谷远征完成'?'<p>可重战培养 80级军队，或从山口前往北境驿路。</p>':''}
   <p class="exp-report-note">战报只保留最近一场，查看不会再次结算。</p>
  </div>
 </details>`:'';
 return `<section class="exp-panel exp-report" data-result="${result||'retreat'}">
  <header class="exp-report-header"><h1>${status}</h1><p>${metadata}</p></header>
  <div class="exp-report-body">
   ${report?reportOverview(report,p):'<p>这场战斗没有可查看的详细记录。</p>'}
  </div>
  <footer class="exp-report-actions">${details}<div class="exp-report-navigation">
   ${button('整编','army')}${button('回营','camp')}${button('继续探索','map','class="exp-primary"')}
  </div></footer>
 </section>`;
}
function reportHonors(honors,details=false){
 if(!honors)return '';
 const {food,materials,spirit}=honors.bonusLoot;
 return `<section class="exp-report-honors" aria-label="战术嘉奖">
  ${honors.awards.map(id=>{
   const {name,xp}=BATTLE_HONORS[id];
   const qualifications=[`实战经验 +${xp}%`];
   if(id==='elite'&&food>0)qualifications.push('粮食 +'+food);
   if(id==='objective'){
    qualifications.unshift('控点 '+honors.controlledObjectives);
    if(materials>0)qualifications.push('营材 +'+materials);
    if(spirit>0)qualifications.push('灵材 +'+spirit);
   }
   return `<article><b>${name}</b><span>${details?qualifications.join(' · '):'经验 +'+xp+'%'}</span></article>`;
  }).join('')}
  ${honors.zeroLossSquads.length?`<p>零阵亡小队 · ${details?honors.zeroLossSquads.map(formationSlotName).join('、'):honors.zeroLossSquads.length+' 队'}</p>`:''}
 </section>`;
}
function reportVeterans(report,details=false){
 const records=(report.rows??[]).filter(row=>row.veteran).map(row=>({row,medals:earnedVeteranMedals(row.veteran)}));
 const withMedals=({row,medals})=>`<span>${UNITS[row.type].name} ${medals.map(medal=>
  `<b class="exp-veteran-medal" data-medal="${medal.id}">${medal.name}</b>`).join(' ')}</span>`;
 const names=records.filter(entry=>entry.medals.length).map(withMedals);
 if(details)return records.length?`<section><h2>老兵荣誉</h2>${records.map(entry=>
  `<p>${withMedals(entry)} · 参战胜利 ${entry.row.veteran.wins} · 无折损胜利 ${entry.row.veteran.flawless}</p>`).join('')}</section>`:'';
 return names.length?`<section class="exp-report-veterans" aria-label="老兵荣誉"><strong>老兵荣誉${names.length>1?' · '+names.length+' 类':''}</strong>${names[0]}</section>`:'';
}
function reportResearch(profile){
 const target=expeditionResearchTarget(profile);
 if(!target)return '';
 return `<section class="exp-report-research" aria-label="下一步研究">
  <div><strong>${target.pair?.name??'下一步研究'}</strong><p>${target.node.name} · ${researchTargetStatus(target)}</p></div>
  ${button('查看成长树','research-target',`data-node="${target.node.id}"`)}
 </section>`;
}
function reportOverview(report,profile){
 const loot=Object.entries(labels).filter(([key])=>report.loot?.[key]>0);
 const lost=report.initial-report.survivors;
 const returnedShare=report.initial>0?Math.round(1000*report.survivors/report.initial)/10:0;
 const upgrades=(report.rows??[]).filter(row=>row.levelAfter>row.level);
 const first=upgrades[0];
 return `<section class="exp-report-strength" aria-label="战损">
  <p class="exp-casualties"><span>出征 <b>${report.initial}</b></span>
   <span>归队 <b>${report.survivors}</b></span><span>阵亡 <b>${lost}</b></span></p>
  ${report.initial>0?`<div class="exp-report-ratio" aria-hidden="true"><span>${returnedShare}%</span>
   <span class="exp-report-track" style="--returned:${returnedShare}%"></span><span>${Math.round((100-returnedShare)*10)/10}%</span></div>`:''}
 </section>
 ${loot.length?`<dl class="exp-report-loot" aria-label="战利品">${loot.map(([key,label])=>
   '<div>'+resourceIcon(key)+'<dt>'+label+'</dt><dd>+'+report.loot[key]+'</dd></div>').join('')}</dl>`:'<p class="exp-report-no-loot">本场无战利品</p>'}
 <div class="exp-report-highlights">${reportHonors(report.honors)}
 ${reportVeterans(report)}
 ${first?`<section class="exp-report-upgrade" aria-label="兵种升级">
  <canvas data-report-portrait="${first.type}" aria-hidden="true"></canvas>
  <div><p>${UNITS[first.type].name}</p><strong>Lv.${first.level} <span aria-hidden="true">→</span> <b>Lv.${first.levelAfter}</b></strong></div>
  ${upgrades.length>1?`<small>另 ${upgrades.length-1} 种升级</small>`:''}
 </section>`:''}${reportResearch(profile)}</div>`;
}
function reportButton(p){return savedBattleReport(p)?button('最近战报','last-report'):''}
function reportTarget(r){
 if(r.kind==='frontier')return '山口边境 · 敌军 '+r.difficulty+' 级';
 const region=r.region==='desert'?DESERT:r.region==='north'?NORTH:null;
 const source=region?[...region.forts,region.boss,...region.outposts,...region.events,...region.patrolOrigins]:[...FORTS,...EVENTS];
 return source.find(x=>x.id===r.targetId)?.name||(r.kind==='patrol'?'野外巡逻战':'远征遭遇战');
}
function reportGrowth(report){
 const rows=report?.rows?.filter(row=>row.levelAfter!==undefined)??[];
 const heading='<h2>兵种实战经验</h2>';
 if(!rows.length)return '<section class="exp-report-growth">'+heading+'<p>本次未增加兵种经验。</p></section>';
 return '<section class="exp-report-growth">'+heading+rows.map(row=>
  '<p>'+UNITS[row.type].name+(row.battleXpGained?' +' +row.battleXpGained+' 经验':'')+
  (row.veteranXp?' · 百战／精锐加成 +'+row.veteranXp+'（'+VETERAN_XP_PERCENT+'%）':'')+
  (row.levelAfter>row.level?' · '+row.level+' → '+row.levelAfter+' 级':'')+'</p>').join('')+'</section>';
}
function reportRows(r){if(!r?.rows)return '';return '<section class="exp-report-rows"><h2>逐兵种战损 · '+r.rows.length+' 类出征兵种</h2><ul>'+r.rows.map(row=>'<li><b>'+UNITS[row.type].name+'</b><span>'+row.level+'级 · 出征 '+row.initial+' → 归队 '+row.survivors+'</span><strong>阵亡 '+(row.initial-row.survivors)+'</strong></li>').join('')+'</ul></section>'}
function reportAdvice(p,r){
 if(!r?.rows)return '';
 const lost=r.initial-r.survivors,army=armySummary(p),average=Math.round(r.rows.reduce((sum,row)=>sum+row.level*row.initial,0)/Math.max(1,r.initial)*10)/10;
 const costs=r.rows.reduce((sum,row)=>{const cost=trainingCost(row.type,row.initial-row.survivors,p);return {gold:sum.gold+cost.gold,food:sum.food+cost.food}},{gold:0,food:0});
 const facts=[];
 if(army.total<WORLD.reliefArmy)facts.push('当前全军 '+army.total+' 人，可返回营地或连通驿站领取基础援助，补足至18人。');
 if(lost)facts.push('按当前训练价补回本场阵亡兵种约需 '+costs.gold+' 金币 / '+costs.food+' 粮食。仅供参考，不会自动训练或扣费；可先少量补兵，再挑战较弱小队。');
 if(average<r.difficulty)facts.push('本场我军平均 '+average+' 级 / 敌军 '+r.difficulty+' 级。可在军队页提升现有兵种等级；人数与等级不等同胜率。');
 const main=r.rows.slice().sort((a,b)=>b.initial-a.initial)[0],current=p.expedition.army[main?.type];
 if(current){
  const cap=Math.min(80,resourceSummary(p).levelCap),level=current.level<cap?'下一次等级提升 '+unitUpgradeCost(p,main.type)+' 金':current.level>=80?'等级已达80级上限':'等级已达当前 '+cap+' 级上限，推进据点后再提升',
   skill=current.skill<Math.min(10,current.level)?'下一次战技 '+skillUpgradeCost(p,main.type)+' 金':current.skill>=10?'战技已满级':'战技已达当前等级限制';
  facts.push('主力'+UNITS[main.type].name+'当前 '+current.level+' 级 / 战技 '+current.skill+' 级：'+level+'；'+skill+'。先比较升级与补兵预算，不必只堆人数或等级。');
 }
 if(!facts.length)facts.push('先查看实际战损，再决定补兵、升级或继续探索。治疗与救援不能复活阵亡士兵。');
 return '<section class="exp-report-advice"><h2>休整建议</h2>'+facts.map(x=>'<p>'+x+'</p>').join('')+'</section>';
}
export function campaignMarkup(p){
 if(!p?.expedition)return '';
 const e=p.expedition,won=e.north?.forts.includes(NORTH.boss.id),tree=treeProgress(p);
 const conquered=regionState(e,'desert')?.forts.includes(DESERT.boss.id);
 return `<div class="exp-campaign-status"><b>当前征程</b>
  <span>河谷据点 ${e.forts.length}/3 · 边境挑战 ${Math.min(8,e.frontierWins||0)}/8 · 北境要塞 ${won?'已攻克':'未攻克'} · 赤沙天关 ${conquered?'已攻克':won?'已开放':'未开放'}</span>
  <small>已开放成长 ${tree}/${PLAYABLE_TREE_NODES.length} 节点。科技、修仙可按需要选择。</small></div>`;
}


function northBriefing(p){return '<section class="exp-panel exp-briefing"><header class="exp-panel-head"><div><small>第二探索区域 · 补给线与侧翼</small><h1>打通驿路，再攻北境</h1></div>'+button('返回地图','map')+'</header><div class="exp-brief-layout"><div class="exp-brief-art"><canvas data-camp-art></canvas><p>沿两座石桥选择行军路线</p></div><div><ol class="exp-steps"><li><b>建立补给线</b><span>驿站可付费修复或击败守军。与营地连通后才能训练、雇佣和设回撤点。</span></li><li><b>先提升主力</b><span>新兵数量不等于战力。用战利品提升等级、战技，战前查看敌军和首发比例。</span></li><li><b>先清侧翼</b><span>两处关隘各切断要塞30名重甲骑兵与30名御剑兵的增援，并停止对应巡逻来源。迷雾和据点进度永久保留。</span></li></ol><details class="exp-brief-note"><summary>远征规则</summary><p>此地军队与河谷共用，阵亡不会补满。点「营地」返回最近的连通补给点；撤退则回已设置的回撤点。主生产仍在河谷，只有一个日结时钟。从西南入口可返回河谷。攻下要塞后，东北山口通往赤沙焦土。</p></details>'+campaignMarkup(p)+'<div class="exp-brief-actions">'+button('继续探索','map','class="exp-primary"')+button('查看军队','army')+reportButton(p)+'</div></div></div></section>'}

function desertBriefing(p){
 return `<section class="exp-panel exp-briefing"><header class="exp-panel-head"><div><small>第三探索区域</small><h1>循烽火，夺赤沙天关</h1></div>${button('返回地图','map')}</header>
  <div class="exp-brief-layout"><div class="exp-brief-art exp-desert-brief-art" role="img" aria-label="赤沙焦土地图"></div><div>
   <ol class="exp-steps"><li><b>点燃烽火台</b><span>修复或打下守军后，永久揭开周边迷雾。连通后可训练兵种和设置回撤点。</span></li>
   <li><b>截断辎重</b><span>辎重队沿北侧驿道往返。拦下可获营材、灵材和口粮，并减少天关守军。</span></li>
   <li><b>走坚地攻关</b><span>流沙会拖慢大地图行军和战场冲锋。先拿下两侧关寨，筹备线膛兵、炮组、雷兵与旗阵。</span></li></ol>
   ${campaignMarkup(p)}<div class="exp-brief-actions">${button('继续探索','map','class="exp-primary"')}${button('查看军队','army')}${reportButton(p)}</div>
  </div></div></section>`;
}
