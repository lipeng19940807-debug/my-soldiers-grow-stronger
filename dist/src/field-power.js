import {battlefieldSiteLayout,enforceFieldBounds} from './field-geometry.js';
import {UNITS} from './game.js';

// Shared combat power formula used identically by both sides before and during combat.
export function unitCombatPower(unit){
 if(!unit)return 0;
 const hp=Math.max(1,Number(unit.maxHp)||0);
 const pace=Math.max(.25,Number(unit.rate)||1);
 const atk=Math.max(.1,Number(unit.atk)||0);
 // Estimate one secondary splash hit. Healers spend some of their attack cycles
 // healing, and herbalists only heal near cover, so value part of that output.
 const type=unit.type;
 const splash=type===7?.45:type===31?.35:type===33?.30:0;
 const healBase=type===6?25:type===17?22:type===29?42:0;
 const healing=healBase ? healBase*hp/UNITS[type].hp : 0;
 const healingShare=type===17?.35:.65;
 const throughput=(atk*(1+splash) + Math.max(0,healing-atk)*healingShare)/pace;
 const reachBonus=unit.ranged ? 1+Math.min(.2,Math.max(0,unit.range-60)/900) : 1;
 const guardBonus=1+Math.max(0,Number(unit.guardMax)||0)/hp*.25;
 return Math.max(1,Math.round(Math.sqrt(hp*throughput)*guardBonus*reachBonus));
}

export function unitLivePower(unit){
 if(!unit||unit.hp<=0)return 0;
 const ratio=Math.max(0,Math.min(1,unit.hp/Math.max(1,unit.maxHp)));
 return unitCombatPower(unit)*ratio;
}

export function estimateFormationPower(battle,slots){
 const byType=new Map();
 for(const row of battle.formationRoster||[]){
  if(!byType.has(row.type))byType.set(row.type,[]);
  byType.get(row.type).push(row);
 }
 let playerPower=0,playerCount=0;
 const sampleCache=new Map();
 for(const entry of slots||[]){
  if(!entry||!entry.count)continue;
  const rows=byType.get(entry.type);
  if(!rows?.length)continue;
  const take=Math.min(entry.count,rows.length);
  for(let i=0;i<take;i++){
   const row=rows[i];
   const key=`${row.type}:${row.level}:${row.skill||0}`;
   let single=sampleCache.get(key);
   if(single===undefined){
    // Pass fixed id & clock so power estimation never consumes battle.random().
    const sample=battle.createUnit(0,row,0,0,0,0);
    single=unitCombatPower(sample);
    sampleCache.set(key,single);
   }
   playerPower+=single;
   playerCount++;
  }
 }
 let enemyPower=0,enemyCount=0;
 for(const unit of battle.units||[]){
  if(unit.side!==1||unit.hp<=0)continue;
  enemyPower+=unitCombatPower(unit);
  enemyCount++;
 }
 return {
  player:{power:Math.round(playerPower),count:playerCount,ratio:1},
  enemy:{power:Math.round(enemyPower),count:enemyCount,ratio:1},
 };
}

export function liveBattlePower(battle){
 const sum=[0,0],count=[0,0];
 for(const unit of battle.units||[]){
  if(unit.hp<=0)continue;
  sum[unit.side]+=unitLivePower(unit);
  count[unit.side]++;
 }
 const init=battle.initialPower??{player:Math.max(1,Math.round(sum[0])),enemy:Math.max(1,Math.round(sum[1]))};
 const pPow=Math.round(sum[0]),ePow=Math.round(sum[1]);
 return {
  player:{power:pPow,count:count[0],ratio:Math.min(1,pPow/Math.max(1,init.player))},
  enemy:{power:ePow,count:count[1],ratio:Math.min(1,ePow/Math.max(1,init.enemy))},
 };
}

export function assignEnemyLanes(battle){
 const {lanes}=battlefieldSiteLayout(battle);
 const bySquad=new Map();
 for(const unit of battle.units||[]){
  if(unit.side!==1||unit.hp<=0)continue;
  const key=unit.squad??`u${unit.id}`;
  const group=bySquad.get(key)||[];
  group.push(unit);
  bySquad.set(key,group);
 }
 battle.enemyLanes=new Map();
 const counts=lanes.map(lane=>({...lane,count:0}));
 let unknownCount=0;
 for(const group of bySquad.values()){
  if(!lanes.length){unknownCount+=group.length;continue}
  const avgY=group.reduce((acc,u)=>acc+u.y,0)/group.length;
  let bestIndex=0,bestDist=Infinity;
  for(let i=0;i<lanes.length;i++){
   const d=Math.abs(avgY-lanes[i].y);
   if(d<bestDist){bestDist=d;bestIndex=i}
  }
  const lane=lanes[bestIndex];
  counts[bestIndex].count+=group.length;
  for(const u of group)battle.enemyLanes.set(u.id,{laneId:lane.id,waypoint:{x:lane.x,y:lane.y}});
 }
 return {lanes:counts,unknownCount,total:counts.reduce((s,l)=>s+l.count,0)+unknownCount};
}

export function enemyLaneIntel(battle){
 const {lanes}=battlefieldSiteLayout(battle);
 const counts=lanes.map(lane=>({...lane,count:0}));
 let unknownCount=0;
 const byId=new Map(counts.map(l=>[l.id,l]));
 for(const unit of battle.units||[]){
  if(unit.side!==1||unit.hp<=0)continue;
  const rec=battle.enemyLanes?.get(unit.id);
  if(rec?.laneId&&byId.has(rec.laneId)){byId.get(rec.laneId).count++;continue}
  if(!lanes.length){unknownCount++;continue}
  let best=counts[0],bestDist=Infinity;
  for(const lane of counts){
   const d=Math.abs(unit.y-lane.y);
   if(d<bestDist){bestDist=d;best=lane}
  }
  best.count++;
 }
 return {lanes:counts,unknownCount,total:counts.reduce((s,l)=>s+l.count,0)+unknownCount};
}

export function normalizeSquadOrder(battle,slots,slot,order){
 if(!order||order.kind==='free')return null;
 const layout=battlefieldSiteLayout(battle);
 if(order.kind==='hold'){
  const fallback=layout.holdPoints[0]??{x:battle.width*.48,y:battle.height*.5,name:'前线'};
  const pt=enforceFieldBounds(battle,{x:Number.isFinite(order.x)?order.x:fallback.x,y:Number.isFinite(order.y)?order.y:fallback.y});
  return {kind:'hold',x:pt.x,y:pt.y,label:order.label||fallback.name||'守线'};
 }
 if(order.kind==='intercept'){
  const lane=layout.lanes.find(l=>l.id===order.laneId)||layout.lanes[0];
  if(!lane)return null;
  const pt=enforceFieldBounds(battle,{x:lane.intercept.x,y:lane.intercept.y});
  return {kind:'intercept',laneId:lane.id,x:pt.x,y:pt.y,label:lane.name};
 }
 if(order.kind==='escort'){
  const target=Number.isInteger(order.targetSlot)&&order.targetSlot!==slot&&slots?.[order.targetSlot]?order.targetSlot:null;
  if(target===null)return null;
  return {kind:'escort',targetSlot:target,label:order.label||'友队'};
 }
 return null;
}

export function pickOrderPreset(battle,slots,slot,kind){
 const layout=battlefieldSiteLayout(battle);
 const current=slots[slot]?.order;
 if(kind==='free')return null;
 if(kind==='hold'){
  const points=layout.holdPoints;
  if(!points.length)return normalizeSquadOrder(battle,slots,slot,{kind:'hold'});
  const idx=current?.kind==='hold'?points.findIndex(p=>Math.hypot(p.x-current.x,p.y-current.y)<30):-1;
  const next=points[(idx+1)%points.length];
  return normalizeSquadOrder(battle,slots,slot,{kind:'hold',x:next.x,y:next.y,label:next.name});
 }
 if(kind==='intercept'){
  const lanes=layout.lanes;
  if(!lanes.length)return null;
  const idx=current?.kind==='intercept'?lanes.findIndex(l=>l.id===current.laneId):-1;
  const next=lanes[(idx+1)%lanes.length];
  return normalizeSquadOrder(battle,slots,slot,{kind:'intercept',laneId:next.id,label:next.name});
 }
 if(kind==='escort'){
  const allies=slots.map((g,i)=>g&&i!==slot?i:-1).filter(i=>i>=0);
  if(!allies.length)return null;
  const idx=current?.kind==='escort'?allies.indexOf(current.targetSlot):-1;
  const nextSlot=allies[(idx+1)%allies.length];
  return normalizeSquadOrder(battle,slots,slot,{kind:'escort',targetSlot:nextSlot});
 }
 return null;
}
