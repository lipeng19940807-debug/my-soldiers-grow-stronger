import {WORLD,END_DAY_TRAVEL,activePosition,resourceSummary,createWorldStepper} from './expedition.js';
export const signed=n=>(n>=0?'+':'')+n;
export function dayClock(p){const elapsed=Math.max(0,Math.min(WORLD.daySeconds,p.expedition.dayProgress)),seconds=Math.ceil(WORLD.daySeconds-elapsed-1e-9);return {day:p.expedition.day,elapsed,percent:elapsed/WORLD.daySeconds*100,remaining:`${String(Math.floor(seconds/60)).padStart(2,'0')}:${String(seconds%60).padStart(2,'0')}`}}
export function dailyPrediction(p){const s=resourceSummary(p),clamp=n=>Math.max(0,Math.min(1e9,n));return {food:clamp(s.food+s.foodIncome-s.foodUpkeep)-s.food,gold:clamp(s.gold+s.goldIncome-s.goldUpkeep)-s.gold}}
export function clockStatus({hidden=false,blocked=false,paused=false,modal=false,receipt=false,mode='world',pendingEncounter=false}={}){if(hidden)return '已暂停 · 游戏在后台';if(blocked)return '已暂停 · 等待保存';if(modal)return '已暂停 · 处理当前事件';if(receipt)return '已暂停 · 查看物资';if(mode!=='world'||pendingEncounter)return '已暂停 · 回地图继续';if(paused)return '已暂停 · 点击继续';return '时间流动中'}
export function campClockMarkup(p){const c=dayClock(p),n=dailyPrediction(p);return `<section class="exp-camp-clock" aria-label="营地内时间暂停"><b>第 ${c.day} 日 · 日结剩余 ${c.remaining}</b><progress max="120" value="${c.elapsed}" aria-label="当天已过时间"></progress><small>已暂停 · 回地图继续 ｜ 预计粮 ${signed(n.food)} / 金 ${signed(n.gold)}</small></section>`}

export function endDayRestriction(profile){
 const anchor=profile.expedition.endDayAnchor;
 if(!anchor)return '';
 const {x,y}=activePosition(profile);
 const remaining=Math.max(0,Math.ceil(END_DAY_TRAVEL-Math.hypot(x-anchor.x,y-anchor.y)));
 return `离开上次等待处再行军 ${remaining} 距离，或完成一场战斗，即可再次结束今日。`;
}

// Patrols continue to move during the wait and can interrupt before settlement.
export function endCurrentDay(profile,stepWorld=createWorldStepper()){
 if(profile.expedition.pendingEncounter)return {ok:false,profile,message:'请先完成当前战斗'};
 const restriction=endDayRestriction(profile);
 if(restriction)return {ok:false,profile,message:restriction};
 let p=profile;
 for(let i=0;i<=Math.ceil(WORLD.daySeconds/.25);i++){
  const dt=Math.min(.25,WORLD.daySeconds-p.expedition.dayProgress);
  const r=stepWorld(p,dt,{active:true,endToday:true,includeNearby:false});
  if(!r.ok)return r;
  p=r.profile;
  if(r.encounter||r.daySettlement)return {...r,profile:p};
 }
 return {ok:false,profile,message:'时间推进未完成，请继续探索'};
}
