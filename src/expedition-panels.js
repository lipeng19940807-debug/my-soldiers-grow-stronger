import {savedBattleReport} from './expedition-report.js';
import {UNITS} from './game.js';
import {treeProgress} from './tree-progression.js';
import {campClockMarkup,dailyPrediction,signed} from './expedition-clock.js';
import {NORTH,connectedOutposts} from './region-north.js';
import {resourceSummary,armySummary,productionCost,productionLimit,WORLD,FORTS,EVENTS,trainingCost,unitUpgradeCost,skillUpgradeCost,frontierStatus} from './expedition.js';
const button=(t,a,extra='')=>'<button data-exp="'+a+'" '+extra+'>'+t+'</button>';
export const resourceIcon=k=>'<i aria-hidden="true" class="exp-resource-art resource-'+k+'"></i>';
const labels={gold:'金币',food:'粮食',materials:'营材',spirit:'灵材',xp:'经验'};
export function expeditionGoal(p){
 const e=p.expedition,a=armySummary(p);
 if(!a.deployed)return {title:'先整编队伍，再出发探索',detail:a.total?'军队 → 将留营士兵编入队伍；当前没有出征士兵':'点「营地」返程领取基础援助，先从小股巡逻恢复资源'};
 if(e.north?.forts.includes(NORTH.boss.id)&&(e.frontierWins??0)>=8)return {title:'两地征程目标已达成',detail:'北境要塞与边境八阶已攻克；可继续收集成长资源、研究已开放80节点与培养军队。后续时代尚未开放'};
 if(e.currentRegion==='north'){const n=e.north;if(n.forts.includes(NORTH.boss.id))return {title:'北境驿路已打通',detail:'可清剿剩余关隘与巡逻来源，或返回河谷继续八阶挑战；地区进度永久保留'};if(!connectedOutposts(n).length)return {title:'建立前线 · 连通第一处驿站',detail:'沿路调查驿站，可付费修复或迎战；连通后可就地付费补兵'};return {title:'打通补给线 · 向山门推进',detail:'先清侧翼可减少山门守军；观察巡逻警戒，失利后回撤至已连通营地'}}
 if((e.frontierWins??0)>=8)return {title:'河谷远征已完成 · 边境八阶全胜',detail:'可重战积累资源、训练80级军队与完善成长树；可到山口点击「地区」探索北境驿路'};
 if(e.forts.length===FORTS.length){const f=frontierStatus(p);return {title:'河谷已平定 · 山口边境 '+f.tier+'阶',detail:a.deployed<f.enemyCount?'当前 '+a.deployed+' 人 / 敌军 '+f.enemyCount+' 人；先点「营地」返程补兵':'山口开启后续战场；先回营补损，再挑战或重战已胜阶'}};
 if(!e.events.length)return {title:'第一步 · 寻找荒野补给',detail:'向东找问号调查；收获后点「营地」返程，训练新兵'};
 if(!e.forts.length&&a.total<=24)return {title:'下一步 · 回营训练新兵',detail:'已找到补给。点「营地」自动返程，再打开军队按人数训练；这是建议，可自由探索'};
 if(!e.forts.length&&a.rows.every(r=>r.level<=1))return {title:'准备首战 · 提升兵种等级',detail:'军队页选择已有士兵，花金币提升一次等级；可跳过，先打游荡小队而非连续硬闯据点'};
 const next=FORTS.find(f=>!e.forts.includes(f.id));
 if(a.deployed<next.enemyCount)return {title:'兵力偏少 · 先探索与扩军',detail:next.name+'有 '+next.enemyCount+' 敌军 / '+next.difficulty+'级；先收补给、打小队，再回营训练'};
 return {title:'夺取据点 · 已占领 '+e.forts.length+'/'+FORTS.length,detail:next.name+'：'+next.enemyCount+'敌军 / '+next.difficulty+'级；阵亡会减员，战后回营补兵'};
}
export function briefingMarkup(p){if(p?.expedition?.currentRegion==='north')return northBriefing(p);return '<section class="exp-panel exp-briefing"><header class="exp-panel-head"><div><small>我的小兵越打越强</small><h1>踏出营地，探索河谷</h1></div></header><div class="exp-brief-layout"><div class="exp-brief-art"><canvas data-camp-art></canvas><p>一支小队，一段征程</p></div><div><ol class="exp-steps"><li><b>探索迷雾</b><span>拖动左下摇杆，或点击地图目的地。</span></li><li><b>发现奇遇</b><span>靠近物资、商人或遗迹，再点击调查。</span></li><li><b>攻占据点</b><span>先收补给、击败游荡小队，回营训练后再攻坚。</span></li></ol><p class="exp-brief-note">这是有限军队：阵亡会扣除人数。点「营地」自动返程，用战利品训练补兵并提升兵种等级。获得营材后，可进「成长」查看研究与兵种训练许可。战前放掩体、战中用鼓舞和治疗。不要连续硬闯据点；生产是额外收入，不必原地等待。</p>'+campaignMarkup(p)+'<div class="exp-brief-actions">'+button('出发探索','map','class="exp-primary"')+button('先去整编','army')+reportButton(p)+'</div></div></div></section>'}
export function campMarkup(p){const s=resourceSummary(p),e=p.expedition,a=armySummary(p);return '<section class="exp-panel exp-camp-redesign"><header class="exp-panel-head"><div><small>生产补给 · 军队休整</small><h1>河谷营地</h1></div><div class="exp-resource-chips"><span>金币 <b>'+p.gold+'</b></span><span>粮食 <b>'+e.food+'</b></span></div>'+button('返回地图','map')+'</header>'+campClockMarkup(p)+'<div class="exp-camp-workspace"><div class="exp-camp-illustration"><canvas data-camp-art></canvas><h2>第 '+e.day+' 日 · 安全休整</h2><p>此页时间暂停，不扣粮食军饷。</p><div>'+button('整编军队','army','class="exp-primary"')+button('进阶解锁','growth')+'</div></div><div class="exp-production-list">'+[['farm','粮田','粮食',s.foodIncome,s.foodUpkeep,18],['shop','商店','金币',s.goldIncome,s.goldUpkeep,12]].map(([kind,title,resource,income,cost,gain])=>{const price=productionCost(p,kind),reason=e.production[kind]>=productionLimit(kind)?'已达 '+productionLimit(kind)+' 处上限':p.gold<price?'金币不足':'';return '<article><div class="exp-production-icon">'+resourceIcon(kind)+'</div><div><h2>'+title+'<small>已建 '+e.production[kind]+' 处</small></h2><p>每日生产 <b>+'+income+'</b> '+resource+' · 全军消耗 '+cost+'</p><strong>预计日结净变化 '+signed(dailyPrediction(p)[kind==='farm'?'food':'gold'])+'</strong></div><div>'+button((kind==='farm'?'开垦':'建造')+' · '+price+' 金','build-'+kind,reason?'disabled':'')+'<small>'+(reason||'每日再增加 '+gain+' '+resource)+'</small></div></article>'}).join('')+'<aside><b>补给与援助</b><p>总兵力不足18人，可补足至18人并补足最低36粮。只补基础兵，不发金币，不能叠加领取。</p>'+button(a.total<WORLD.reliefArmy?'领取基础援助':'兵力充足，无需援助','relief',a.total>=WORLD.reliefArmy?'disabled':'')+button('设置与存档','settings')+reportButton(p)+'</aside></div></div><footer class="exp-army-foot"><span>每 '+WORLD.daySeconds+' 秒活跃探索 = 1 游戏日 · 离线不扣粮</span><span>巡逻敌军被击败 '+WORLD.patrolRespawnDays+' 日后会在远处重生</span></footer></section>'}
export function resultMarkup(p,report=savedBattleReport(p)){
 const north=(report?.region||p.expedition.currentRegion)==='north',completed=(p.expedition.frontierWins??0)>=8,
  won=p.expedition.lastSettlement?.result==='win',done=p.expedition.forts.length===FORTS.length;
 const status=won?(north?'北境战斗胜利':completed?'河谷远征完成':'战斗胜利'):p.expedition.lastSettlement?.result==='loss'?'战斗失利':'队伍已撤回营地';
 const narrative=won?(north?'战利品与幸存者已保存，前线据点与补给进度永久保留。回到连通营地训练补损，再继续探索。':completed?'河谷三据点与边境八阶均已攻克。当前区域的征程已完成，可重战积累资源，将军队练至80级并完善成长树。也可到山口点击「地区」，继续探索北境驿路。':done?'河谷据点已全部占领，可从山口挑战八阶，或点击「地区」进入北境驿路。':'战利品已按实际数量入库，继续壮大队伍。'):'只保留幸存士兵。可在营地训练新兵或领取基础援助。';
 return '<section class="exp-panel exp-report"><header class="exp-panel-head"><div><small>远征战报 · 已保存'+(report?.day?' · 第 '+report.day+' 日':'')+'</small><h1>'+status+'</h1></div>'+button('返回地图','map')+'</header><div class="exp-report-body">'+(report?.targetId?'<h2 class="exp-report-target">'+reportTarget(report)+'</h2>':'')+'<p>'+narrative+'</p><div class="exp-report-loot">'+(Object.entries(report?.loot||{}).filter(([,n])=>n>0).map(([k,n])=>'<article>'+resourceIcon(k)+'<span>'+(labels[k]||k)+'</span><b>+'+n+'</b></article>').join('')||'<p>本次没有新增战利品。</p>')+'</div>'+(report?'<div class="exp-casualties"><span>出征 <b>'+report.initial+'</b></span><span>幸存归队 <b>'+report.survivors+'</b></span><span>阵亡 <b>'+(report.initial-report.survivors)+'</b></span></div>':'')+reportRows(report)+reportAdvice(p,report)+'<p class="exp-report-note">当前等级上限 '+resourceSummary(p).levelCap+' · 全军 '+armySummary(p).total+' 人 · 粮食 '+p.expedition.food+' · 金币 '+p.gold+'<br>幸存者已归队，阵亡已扣除。没有无限补兵。'+(report?.version?'战报只保留最近一场，查看不会再次结算。':'')+'</p><div class="exp-report-actions">'+button('继续探索','map','class="exp-primary"')+button('整编军队','army')+button('返回营地','camp')+'</div></div></section>';
}
function reportButton(p){return savedBattleReport(p)?button('最近战报','last-report'):''}
function reportTarget(r){
 if(r.kind==='frontier')return '山口边境 · 敌军 '+r.difficulty+' 级';
 const source=r.region==='north'?[...NORTH.forts,NORTH.boss,...NORTH.outposts,...NORTH.events,...NORTH.patrolOrigins]:[...FORTS,...EVENTS];
 return source.find(x=>x.id===r.targetId)?.name||(r.kind==='patrol'?'野外巡逻战':'远征遭遇战');
}
function reportRows(r){if(!r?.rows)return '';return '<details class="exp-report-rows"><summary>逐兵种战损 · '+r.rows.length+' 类出征兵种</summary><ul>'+r.rows.map(row=>'<li><b>'+UNITS[row.type].name+'</b><span>'+row.level+'级 · 出征 '+row.initial+' → 归队 '+row.survivors+'</span><strong>阵亡 '+(row.initial-row.survivors)+'</strong></li>').join('')+'</ul></details>'}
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
 return '<aside class="exp-report-advice"><b>下一步 · 休整与准备</b>'+facts.map(x=>'<p>'+x+'</p>').join('')+'</aside>';
}
export function campaignMarkup(p){
 if(!p?.expedition)return '';
 const e=p.expedition,n=e.north,won=n?.forts.includes(NORTH.boss.id),tree=treeProgress(p);
 return '<div class="exp-campaign-status"><b>当前征程</b><span>河谷据点 '+e.forts.length+'/3 · 边境挑战 '+Math.min(8,e.frontierWins||0)+'/8 · 北境要塞 '+(won?'已攻克':'未攻克')+'</span><small>已开放成长 '+tree+'/80 节点。科技、修仙可按需要选择，不要求全点；后续时代仍为规划。</small></div>';
}


function northBriefing(p){return '<section class="exp-panel exp-briefing"><header class="exp-panel-head"><div><small>第二探索区域 · 补给线与侧翼</small><h1>打通驿路，再攻北境</h1></div>'+button('返回地图','map')+'</header><div class="exp-brief-layout"><div class="exp-brief-art"><canvas data-camp-art></canvas><p>沿两座石桥选择行军路线</p></div><div><ol class="exp-steps"><li><b>建立补给线</b><span>驿站可付费修复或击败守军。与营地连通后才能训练、雇佣和设回撤点。</span></li><li><b>先提升主力</b><span>新兵数量不等于战力。用战利品提升等级、战技，战前查看敌军和首发比例。</span></li><li><b>先清侧翼</b><span>两处关隘各削减要塞60守军，并停止对应巡逻来源。迷雾和据点进度永久保留。</span></li></ol><p class="exp-brief-note">此地军队与河谷共用，阵亡不会补满。点「营地」返回最近的连通补给点；撤退则回已设置的回撤点。主生产仍在河谷，只有一个日结时钟。随时可从西南入口返回河谷，八阶挑战独立保留。</p>'+campaignMarkup(p)+'<div class="exp-brief-actions">'+button('继续探索','map','class="exp-primary"')+button('查看军队','army')+reportButton(p)+'</div></div></div></section>'}
