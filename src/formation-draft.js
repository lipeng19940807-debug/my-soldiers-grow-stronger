import {battlefieldSiteLayout} from './field-geometry.js';
import {normalizeSquadOrder} from './field-power.js';
import {validEscort} from './field-command.js';

const MAX_GROUP=1000;
export const formationEncounterKey=b=>[b.region??'valley',b.kind,b.targetId].join('/');
function validOrder(order,index){
 if(order==null)return true;
 if(typeof order!=='object')return false;
 if(order.kind==='hold')return Number.isFinite(order.x)&&Number.isFinite(order.y);
 if(order.kind==='intercept')return typeof order.laneId==='string'&&/^[a-z0-9-]{1,32}$/.test(order.laneId);
 return order.kind==='escort'&&Number.isInteger(order.targetSlot)&&order.targetSlot>=0&&order.targetSlot<9&&order.targetSlot!==index;
}
export function validFormationDraft(draft,unitCount){
 return !!draft&&typeof draft.key==='string'&&/^[a-z0-9-]+\/(fort|patrol|event|frontier)\/[a-z0-9-]{1,80}$/.test(draft.key)&&
  Array.isArray(draft.slots)&&draft.slots.length===9&&draft.slots.some(Boolean)&&
  draft.slots.reduce((total,g)=>total+(g?.count??0),0)<=MAX_GROUP&&
  draft.slots.every((g,index)=>g===null||g&&Number.isInteger(g.type)&&g.type>=0&&g.type<unitCount&&
   Number.isInteger(g.count)&&g.count>0&&g.count<=MAX_GROUP&&validOrder(g.order,index));
}
function draftOrder(order){
 if(order?.kind==='hold')return {kind:'hold',x:order.x,y:order.y};
 if(order?.kind==='intercept')return {kind:'intercept',laneId:order.laneId};
 if(order?.kind==='escort')return {kind:'escort',targetSlot:order.targetSlot};
 return null;
}
export function recordFormationDraft(encounter,slots){
 if(!Array.isArray(slots)||slots.length!==9)return null;
 return {key:formationEncounterKey(encounter),slots:slots.map(g=>g?{type:g.type,count:g.count,order:draftOrder(g.order)}:null)};
}
export function reuseFormationDraft(encounter,draft,battle){
 if(!validFormationDraft(draft,battle.unitDefinitions.length)||draft.key!==formationEncounterKey(encounter))return null;
 const stock=new Map(battle.original[0].map(row=>[row.type,row.count]));
 let capacity=battle.playerCap;
 const slots=draft.slots.map(group=>{
  if(!group)return null;
  const count=Math.min(group.count,capacity,stock.get(group.type)??0);
  if(!count)return null;
  stock.set(group.type,stock.get(group.type)-count);
  capacity-=count;
  return {...group,count};
 });
 if(!slots.some(Boolean))return null;
 const validOrders=new Map(),{holdPoints}=battlefieldSiteLayout(battle);
 for(const [index,group] of slots.entries()){
  if(!group)continue;
  const raw=group.order?.kind==='hold'?{...group.order,label:holdPoints.find(point=>
   Math.hypot(point.x-group.order.x,point.y-group.order.y)<30)?.name??'定点'}:group.order;
  const order=normalizeSquadOrder(battle,slots,index,raw);
  group.order=order?.kind==='escort'&&!validEscort(validOrders,index,order.targetSlot)?null:order;
  if(group.order)validOrders.set(index,group.order);
 }
 return slots;
}
