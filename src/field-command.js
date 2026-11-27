import {enforceFieldBounds} from './field-geometry.js';

export function effectiveSquadOrder(battle,unit){
 return unit.side===0&&!battle.fullAssault?battle.squadOrders?.get(unit.squad):null;
}

export function receivesRally(battle,unit){
 return unit.side===0&&battle.rally&&!effectiveSquadOrder(battle,unit);
}

export function squadCounts(battle){
 const counts=Array(9).fill(0);
 for(const unit of battle.units){
  if(!unit.side&&unit.hp>0&&unit.squad>=0&&unit.squad<9)counts[unit.squad]++;
 }
 return counts;
}

// A wave joins the smallest surviving starting squad of its own type.
// If all such squads fell, rebuild the first one. Reserve-only types stay independent.
export function reinforcementSlot(battle,type,counts){
 let best=null,first=null;
 for(const [slot,squadType] of battle.deployedTypes.entries()){
  if(squadType!==type)continue;
  if(first===null)first=slot;
  if(counts[slot]&&(best===null||counts[slot]<counts[best]))best=slot;
 }
 const slot=best??first;
 if(slot!==null)counts[slot]++;
 return slot??9+type;
}

function reconsider(battle,slot){
 for(const unit of battle.units){
  if(unit.side||slot!=null&&unit.squad!==slot)continue;
  unit.targetId=null;
  unit.orderState='';
  unit.rallyArrived=false;
 }
 battle.aiClock=0;
}

// Follow the existing escort chain before accepting a new link.
export function validEscort(orders,slot,target){
 const visited=new Set([slot]);
 while(target!=null){
  if(visited.has(target))return false;
  visited.add(target);
  const next=orders.get(target);
  target=next?.kind==='escort'?next.targetSlot:null;
 }
 return true;
}

export function commandSquad(battle,slot,point,targetSlot=null){
 if(battle.phase!=='battle'||battle.fullAssault||!Number.isInteger(slot)||!battle.units.some(u=>!u.side&&u.squad===slot&&u.hp>0))return null;
 let order;
 if(targetSlot!=null&&targetSlot!==slot){
  if(!battle.units.some(u=>!u.side&&u.squad===targetSlot&&u.hp>0))return null;
  if(!validEscort(battle.squadOrders,slot,targetSlot))return null;
  order={kind:'escort',targetSlot};
 }else{
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y))return null;
  const position=enforceFieldBounds(battle,{x:point.x,y:point.y});
  const kind=position.x>battle.width/2?'advance':'hold';
  order={kind,...position};
 }
 battle.squadOrders.set(slot,order);
 reconsider(battle,slot);
 return order;
}

export function toggleFullAssault(battle){
 if(battle.phase!=='battle')return false;
 battle.fullAssault=!battle.fullAssault;
 battle.rally=null;
 reconsider(battle,null);
 return true;
}

export function restoreOrders(battle,slot=null){
 if(battle.phase!=='battle')return false;
 if(slot===null){
  battle.rally=null;
  battle.fullAssault=false;
  battle.squadOrders=new Map(battle.startingOrders);
 }else{
  if(battle.fullAssault||battle.deployedTypes?.[slot]==null)return false;
  const original=battle.startingOrders.get(slot);
  if(original?.kind==='escort'&&!validEscort(battle.squadOrders,slot,original.targetSlot))return false;
  if(original)battle.squadOrders.set(slot,original);
  else battle.squadOrders.delete(slot);
 }
 reconsider(battle,slot);
 return true;
}
