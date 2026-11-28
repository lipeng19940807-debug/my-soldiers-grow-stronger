import {VETERAN_MEDALS} from './expedition-veterans.js';
import {UNITS,unitAvailable,unitDisplayName} from './game.js';
import {armySummary,resourceSummary,trainingCost,unitUpgradeCost,skillUpgradeCost,unitBattleXpRequired,WORLD} from './expedition.js';
import {FieldBattle,fieldAbility,expeditionCommanderBonus} from './field-battle.js';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const btn=(label,action,type,reason='')=>`<button data-exp="${action}" data-type="${type}" ${reason?'disabled':''} title="${esc(reason)}">${label}</button>`;
function armyVeteranProgress(record){
 const earned=VETERAN_MEDALS.filter(m=>(record?.[m.field]??0)>=m.threshold);
 return `<details class="ac-medals exp-veteran-progress"><summary aria-label="兵种老兵荣誉">${earned.map(m=>`<b data-medal="${m.id}">${m.name}</b>`).join('')||'荣誉'} ▾</summary>
  <div>${VETERAN_MEDALS.map(m=>`<p><b>${m.name}</b> <span title="${m.condition}">${m.label} ${record?.[m.field]??0}/${m.threshold}</span></p>`).join('')}</div></details>`;

}
export function armyMarkup(p,selected,atCamp,quantity=1){
 const army=armySummary(p),cap=resourceSummary(p).levelCap,types=UNITS.map((u,i)=>i).filter(t=>unitAvailable(p,t));
 const type=types.includes(selected)?selected:types[0],r=army.rows.find(r=>r.type===type)||{count:0,deployed:0,level:1,skill:0},cost=trainingCost(type,1,p),u=UNITS[type];
 const preview=new FieldBattle({player:[{type,count:1,level:r.level,skill:r.skill}],enemy:[],initialCap:1,profile:p}).units[0];
 const trainingReason=n=>!atCamp?'返回营地后可训练':army.total+n>WORLD.armyCap?'军队容量不足':p.gold<cost.gold*n?'金币不足':p.expedition.food<cost.food*n?'粮食不足':'';
 const levelReason=!r.count?'先训练该兵种':r.level>=cap?(cap>=80?'已达80级上限':cap>=10?'北境关隘或山口边境胜利提升上限':'占领据点解锁更高等级'):p.gold<unitUpgradeCost(p,type)?'金币不足':'';
 const requiredXp=unitBattleXpRequired(r.level),battleXp=r.battleXp??0;
 const experience=r.level>=80?'兵种已满级':r.level>=cap
  ?`实战经验 ${battleXp} / ${requiredXp} · 推进征程解锁等级上限`
  :`实战经验 ${battleXp} / ${requiredXp} · ${battleXp>=requiredXp?'下次参战结算可升级':'距升级 '+(requiredXp-battleXp)+' 点'}`;
 const skillReason=!r.count?'先训练该兵种':r.skill>=Math.min(10,r.level)?'先提升兵种等级':p.gold<skillUpgradeCost(p,type)?'金币不足':'';
 const ability=fieldAbility(type),briefAbility=ability.split(/[，。；、]/)[0];
 const shortAbility=briefAbility.length>12?briefAbility.slice(0,11)+'…':briefAbility;
 const reserve=r.count-r.deployed,levelCost=unitUpgradeCost(p,type),skillCost=skillUpgradeCost(p,type);
 const roster=types.map(t=>{
  const row=army.rows.find(row=>row.type===t),name=esc(unitDisplayName(p,t));
  return `<button data-exp="select-unit" data-type="${t}" aria-pressed="${t===type}" aria-label="${name} 出征${row?.deployed||0} 拥有${row?.count||0}">
   <canvas data-army-portrait="${t}"></canvas><span><b>${name}</b><small>${UNITS[t].role}</small></span>
   <strong>${row?.deployed||0}<small>/${row?.count||0}</small></strong></button>`;
 }).join('');
 return `<section class="exp-panel exp-army-redesign ac-page">
  <header class="exp-panel-head ac-head"><button data-exp="map" aria-label="返回地图">‹ 地图</button><h1>军队整编</h1>
   <div class="ac-wallet"><span>金 <b>${p.gold}</b></span><span>粮 <b>${p.expedition.food}</b></span><span>出征 <b>${army.deployed}/${army.total}</b></span></div>
   ${btn('雇佣 5 人 · 40 金','merc',0,!atCamp?'请返回营地':p.gold<40?'金币不足':army.total+5>WORLD.armyCap?'军队容量不足':'')}</header>
  <div class="ac-army-layout"><nav aria-label="选择兵种" class="ac-roster"><div>${roster}</div>${btn('＋ 解锁新兵种','growth',type)}</nav>
   <article class="ac-desk"><div class="ac-unit"><canvas data-army-portrait="${type}"></canvas><div class="ac-identity">
    <h2>${esc(unitDisplayName(p,type))}</h2><small>${esc(u.role)} · Lv.${r.level}/${cap}</small>
    <details class="ac-ability"><summary aria-label="查看兵种特性">${esc(shortAbility)} ▾</summary><p>${esc(ability)}</p></details></div>
    <div class="ac-unit-values"><div class="ac-stats"><span>攻击<b>${Math.round(preview.atk*10)/10}</b></span><span>生命<b>${Math.round(preview.maxHp)}</b></span><span>射程<b>${Math.round(preview.range)}</b></span></div>
     ${armyVeteranProgress(r.veteran)}</div></div>
    <div class="ac-orders"><section class="ac-muster"><h3 title="只调整队伍，不花钱、不增加士兵">兵力调度 <small>出征 ${r.deployed} · 留营 ${reserve}</small></h3>
     <div class="ac-adjust">${btn('−1','formation-one-sub',type,!r.deployed?'没有可留营的士兵':'')}${btn('+1','formation-one-add',type,!reserve?'所有士兵已出征':'')}
     ${r.deployed>1?btn('全留营','formation-all-sub',type):''}${reserve>1?btn('全编','formation-all-add',type):''}${reserve?btn('遣散','dismiss-preview',type,!atCamp?'仅能在营地遣散':''):''}</div>
     <h3 class="ac-training-label">训练新兵 <small>${atCamp?'已连通补给':'返回营地后可训练'}</small></h3>
     <select class="ac-count-select" data-recruit-count aria-label="训练人数">${[1,10,50,100].map(n=>`<option value="${n}" ${n===quantity?'selected':''}>${n} 人</option>`).join('')}</select>
     <div class="ac-amount" role="group" aria-label="训练人数">${[1,10,50,100].map(n=>`<button data-exp="recruit-quantity" data-count="${n}" aria-pressed="${n===quantity}">${n}</button>`).join('')}</div>
     ${atCamp?btn(`训练 ${quantity} 人 · ${cost.gold*quantity}金 ${cost.food*quantity}粮`,'train-batch',type,trainingReason(quantity)):btn('返营补兵 →','camp',type)}
     ${atCamp&&trainingReason(quantity)?`<small class="ac-reason">${trainingReason(quantity)}</small>`:''}</section>
     <section class="ac-growth"><h3>等级与战技</h3>
      ${btn(`升级 ${r.level}<i> → </i>${Math.min(cap,r.level+1)} · ${levelCost} 金`,'unit-upgrade',type,levelReason)}
      <div class="ac-xp" title="${experience}"><progress max="${requiredXp}" value="${battleXp}" aria-label="实战经验"></progress><small>${levelReason||`经验 ${battleXp}/${requiredXp} · 攻血 +9%`}</small></div>
      ${btn(`战技 ${r.skill}<i> → </i>${Math.min(10,r.skill+1)} · ${skillCost} 金`,'skill-upgrade',type,skillReason)}<small>${skillReason||'攻击系数 +5%'}</small>
     </section></div></article></div>
  <footer class="ac-footer">日耗 ${army.foodDaily} 粮 · ${army.wagesDaily} 金军饷 <span>统帅 +${Math.round(expeditionCommanderBonus(p)*1000)/10}% · 战场上限 ${WORLD.fieldCap}</span></footer>
 </section>`;
}
