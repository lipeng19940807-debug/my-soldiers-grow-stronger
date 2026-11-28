import {UNITS,unitDisplayName} from './game.js';
import {formationCells} from './field-formation.js';
import {deploymentView} from './field-geometry.js';
import {estimateFormationPower} from './field-power.js';

export const formationTotal = slots => slots.reduce((sum,slot)=>sum+(slot?.count??0),0);
export const formationCount = (slots,type) => slots.reduce((sum,slot)=>sum+(slot?.type===type?slot.count:0),0);
export const formationRemaining = (row,battle,slots) => Math.min(
 row.count-formationCount(slots,row.type),
 battle.playerCap-formationTotal(slots),
);

export function formationColumn(type){
 const unit=UNITS[type];
 if(/防御|护阵/.test(unit.role))return 2;
 if(unit.range>=150||/治疗/.test(unit.role))return 0;
 return 1;
}

function preferredCell(slots,type,part){
 const column=formationColumn(type);
 const preference=[3+column,column,6+column,4,3,5,1,0,2,7,6,8];
 if(part>0&&slots.slice(0,3).filter(Boolean).length>slots.slice(6).filter(Boolean).length){
  [preference[1],preference[2]]=[preference[2],preference[1]];
 }
 return preference.find(i=>!slots[i]);
}

export function autoFormation(battle){
 const slots=Array(9).fill(null);
 const rows=battle.original[0].filter(row=>row.count>0).sort((a,b)=>b.count-a.count).slice(0,Math.min(slots.length,battle.playerCap));
 const total=rows.reduce((sum,row)=>sum+row.count,0);
 let available=total-rows.length;
 let budget=Math.min(total,battle.playerCap)-rows.length;
 const groups=[];
 for(const row of rows){
  // Give every selected type a place and split the remaining capacity by troop strength.
  const extra=available?Math.round((row.count-1)*budget/available):0;
  available-=row.count-1;
  budget-=extra;
  groups.push({type:row.type,count:extra+1,cells:1});
 }
 for(let left=slots.length-groups.length;left>0;left--){
  let largest,maxPerCell=120;
  for(const group of groups){
   const perCell=group.count/group.cells;
   if(perCell>maxPerCell){largest=group;maxPerCell=perCell}
  }
  if(!largest)break;
  largest.cells++;
 }
 // Place each type's main group first, then fill the flanks with split squads.
 const longestSplit=Math.max(0,...groups.map(group=>group.cells));
 for(let part=0;part<longestSplit;part++)for(const group of groups){
  if(part>=group.cells)continue;
  const count=Math.floor(group.count/group.cells)+Number(part<group.count%group.cells);
  slots[preferredCell(slots,group.type,part)]={type:group.type,count};
 }
 return slots;
}

const esc = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const countText = count => count.toLocaleString('zh-CN')+' 人';
const name = (battle,type) => esc(unitDisplayName(battle.profile,type));
const columns=['后排','中排','前排'];
const lanes=['上路','中路','下路'];

export const formationSlotName=index=>lanes[Math.floor(index/3)]+columns[index%3];
export const formationPlacementLabel=(battle,state)=>`已上阵 ${formationTotal(state.slots)}/${Math.min(battle.initial[0],battle.playerCap)}`;
export const formationCellLabel=(battle,index,group)=>`${lanes[Math.floor(index/3)]}${columns[index%3]}，${group?unitDisplayName(battle.profile,group.type)+' '+countText(group.count):'空位'}`;

function formationTypeAvailability(battle,state,row){
 const unassigned=row.count-formationCount(state.slots,row.type);
 const remaining=formationRemaining(row,battle,state.slots);
 return {unassigned,remaining,title:`${unitDisplayName(battle.profile,row.type)} · ${unassigned} 人可调配${unassigned&&!remaining?' · 首发已满':''}`};
}

const orderTag={hold:'守线',intercept:'拦截',escort:'护卫'};

function formationCellContents(battle,group){
 const tag=group?.order?.kind&&orderTag[group.order.kind];
 return `${group?`<b class="exp-form-count">${countText(group.count)}</b>${tag?`<i class="exp-form-order is-${group.order.kind}">${tag}</i>`:''}<span class="exp-form-unit">${name(battle,group.type)}</span>`:''}`;
}

export function formationBoardMarkup(battle,state){
 const cells=formationCells(battle.width,battle.height,battle.wideField,battle.site);
 const view=deploymentView(battle);
 const css=({x,y,width,height})=>`--cell-x:${(x-view.x)/view.width*100}%;--cell-y:${(y-view.y)/view.height*100}%;--cell-w:${width/view.width*100}%;--cell-h:${height/view.height*100}%`;
 return `<div class="exp-form-field ${state.cover?'is-cover':''} ${state.move?'is-moving':''}" role="group" aria-label="九格布阵">
 ${columns.map((title,i)=>`<span class="exp-form-col" style="${css(cells[i])}">${title}</span>`).join('')}
 ${cells.map((cell,i)=>{
  const group=state.slots[i];
  return `<button type="button" class="exp-form-cell" style="${css(cell)}" data-exp="formation-cell" data-slot="${i}" data-type="${group?.type??''}" data-occupied="${Boolean(group)}" aria-pressed="${i===state.edit}" aria-label="${esc(formationCellLabel(battle,i,group))}" ${state.cover?'disabled':''}>${formationCellContents(battle,group)}</button>`;
 }).join('')}
 </div>`;
}

export function formationCommandMarkup(battle,state,button){
 const group=state.slots[state.edit],row=group&&battle.original[0].find(r=>r.type===group.type);
 const max=group?group.count+formationRemaining(row,battle,state.slots):0;
 const selected=battle.original[0].find(r=>r.type===state.type);
 const canPlace=selected&&formationRemaining(selected,battle,state.slots)>0;
 const otherAllies=state.slots.filter((g,i)=>g&&i!==state.edit).length>0;
 const orderKind=group?.order?.kind||'free';
 let hint=canPlace?'拖头像到空格，或选兵种后点空格':'拖小队换位，点小队调整人数与指令';
 if(group)hint=orderKind==='hold'?'已设守线：点地图可通行处改点，或再点「守线」切换':orderKind==='intercept'?'已设拦截：再点「拦截」或点地图切换通路':orderKind==='escort'?'已设护卫：再点「护卫」切换友队':'拖小队换位，或下方指定守线 / 拦截 / 护卫';
 if(state.move)hint='点目标格换位';
 if(state.cover)hint='点蓝区放掩体，减轻远程伤害';
 return `<div class="exp-form-command">${group||state.cover||state.move?`<div class="exp-form-hint">${hint}</div>`:''}
 ${group&&!state.cover?`<div class="exp-form-edit" role="group" aria-label="调整小队"><strong>${name(battle,group.type)}</strong>
 <div class="exp-form-orders" role="group" aria-label="小队指令">${button('自由','order-free',`aria-pressed="${orderKind==='free'}"`)}${button(orderKind==='hold'&&group.order?.label?`守线·${esc(group.order.label)}`:'守线','order-hold',`aria-pressed="${orderKind==='hold'}"`)}${button(orderKind==='intercept'&&group.order?.label?`拦截·${esc(group.order.label)}`:'拦截','order-intercept',`aria-pressed="${orderKind==='intercept'}"`)}${button('护卫','order-escort',`aria-pressed="${orderKind==='escort'}" ${otherAllies?'':'disabled'}`)}</div>
 <div class="exp-form-edit-actions">
 ${button('−','formation-minus',`aria-label="减少一人" ${group.count<=1?'disabled':''}`)}<input data-formation-count aria-label="小队人数" type="number" inputmode="numeric" min="1" max="${max}" value="${group.count}">
 ${button('＋','formation-plus',`aria-label="增加一人" ${group.count>=max?'disabled':''}`)}${button('一半','formation-half',`title="小队人数减半" ${group.count<=1?'disabled':''}`)}${button('全派','formation-max',max===group.count?'disabled':'')}
 ${button(state.move?'取消换位':'换位','formation-move',`aria-pressed="${state.move}"`)}${button('移除','formation-remove')}${button('×','formation-close','aria-label="收起小队调整"')}</div></div>`:''}
 <div class="exp-form-bar">
 ${button('自动','formation-auto','aria-label="一键布阵"')}${state.previous?button('沿用','formation-reuse','aria-label="沿用上次布阵"'):''}${button('清空','formation-clear',formationTotal(state.slots)?'':'disabled')}
 <div class="exp-form-roster" role="group" aria-label="选兵种">${battle.original[0].filter(r=>r.count>0).map(r=>{
  const {unassigned,remaining,title}=formationTypeAvailability(battle,state,r);
  return `<button type="button" data-exp="formation-type" data-type="${r.type}" class="exp-form-type" data-empty="${remaining<=0}" aria-pressed="${state.type===r.type&&!state.cover}" aria-label="${esc(title)}" title="${esc(title)}"><canvas data-formation-portrait="${r.type}" aria-hidden="true"></canvas><span>${name(battle,r.type)}</span><b data-formation-unassigned>${unassigned}</b></button>`;
 }).join('')}</div>
 ${state.cover?button('撤销','undo-cover',battle.deployedCoverCount?'':'disabled'):''}
 ${button(state.cover?'返回布阵':'放置掩体','formation-cover',`aria-pressed="${state.cover}"`)}
 ${button('撤退','retreat','class="exp-form-retreat"')}${button('开始战斗','start-battle',`class="exp-form-start" ${formationTotal(state.slots)?'':'disabled'}`)}
 </div></div>`;
}

export function updateFormationNumbers(root,battle,state,{keepInput=false}={}){
 const group=state.slots[state.edit];
 if(!group)return;
 const cell=root.querySelector(`[data-slot="${state.edit}"]`);
 const badge=cell.querySelector('.exp-form-count');
 badge.textContent=countText(group.count);
 cell.setAttribute('aria-label',formationCellLabel(battle,state.edit,group));
 root.querySelector('#exp-battle-count').textContent=formationPlacementLabel(battle,state);
 const power=estimateFormationPower(battle,state.slots);
 for(const side of ['player','enemy']){
  const val=root.querySelector(`[data-power-val="${side}"]`),cnt=root.querySelector(`[data-power-count="${side}"]`);
  if(val)val.textContent=power[side].power.toLocaleString('zh-CN');
  if(cnt)cnt.textContent=`${power[side].count} 人`;
 }
 updateFormationRoster(root,battle,state);
 const row=battle.original[0].find(r=>r.type===group.type);
 const max=group.count+formationRemaining(row,battle,state.slots);
 const input=root.querySelector('[data-formation-count]');
 input.max=max;
 if(!keepInput)input.value=group.count;
 for(const [action,disabled] of [['minus',group.count<=1],['half',group.count<=1],['plus',group.count>=max],['max',group.count>=max]]){
  root.querySelector(`[data-exp="formation-${action}"]`).disabled=disabled;
 }
}


function updateFormationRoster(root,battle,state){
 for(const card of root.querySelectorAll('[data-exp="formation-type"]')){
  const row=battle.original[0].find(r=>r.type===Number(card.dataset.type));
  const {unassigned,remaining,title}=formationTypeAvailability(battle,state,row);
  card.querySelector('[data-formation-unassigned]').textContent=unassigned;
  card.setAttribute('data-empty',remaining<=0);
  card.setAttribute('aria-pressed',state.type===row.type&&!state.cover);
  card.setAttribute('aria-label',title);
  card.title=title;
 }
}

export function patchFormation(root,battle,state,button){
 const board=root.querySelector('.exp-form-field');
 board.className=`exp-form-field ${state.cover?'is-cover':''} ${state.move?'is-moving':''}`;
 for(const [i,group] of state.slots.entries()){
  const cell=board.querySelector(`[data-slot="${i}"]`);
  cell.setAttribute('data-type',group?.type??'');
  cell.setAttribute('data-occupied',Boolean(group));
  cell.setAttribute('aria-pressed',i===state.edit);
  cell.setAttribute('aria-label',formationCellLabel(battle,i,group));
  cell.disabled=state.cover;
  const markup=formationCellContents(battle,group);
  if(cell.innerHTML!==markup)cell.innerHTML=markup;
 }
 const oldCommand=root.querySelector('.exp-form-command');
 const staged=root.ownerDocument.createElement('div');
 staged.innerHTML=formationCommandMarkup(battle,state,button);
 const command=staged.querySelector('.exp-form-command');
 command.querySelector('.exp-form-roster').replaceWith(oldCommand.querySelector('.exp-form-roster'));
 oldCommand.replaceWith(command);
 updateFormationRoster(command,battle,state);
 root.querySelector('#exp-battle-count').textContent=formationPlacementLabel(battle,state);
 root.querySelector('.exp-field').setAttribute('aria-label',state.cover?
  '点击蓝色虚线区域放置'+(battle.coverMaterial()==='stone'?'低石墙':'木掩体'):'战前布阵地形');
}
