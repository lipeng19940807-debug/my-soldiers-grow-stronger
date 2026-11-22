import {fieldGeometry,riverSide,nearestCrossing} from './field-geometry.js';

export function squadFigures(count){
 if(count<=6)return count;
 if(count<40)return 6;
 if(count<80)return 8;
 return count<140?10:12;
}

export function livingSquads(battle,{separateBanks=false}={}){
 const squads=new Map();
 const bridge=separateBanks&&battle.terrain==='bridge'?fieldGeometry(battle).bridge:null;
 for(const unit of battle.units){
  if(unit.hp<=0)continue;
  const key=`${unit.side}:${unit.squad??9+unit.type}:${unit.type}`;
  let group=squads.get(key);
  if(!group){
   group={side:unit.side,type:unit.type,slot:unit.squad,count:0,regions:new Map()};
   squads.set(key,group);
  }
  const region=bridge?riverSide(bridge,unit):0;
  const crossing=bridge&&region===0?nearestCrossing(bridge,unit.y):null;
  const partKey=crossing??region;
  let part=group.regions.get(partKey);
  if(!part){
   part={region,crossing,members:[],x:0,y:0};
   group.regions.set(partKey,part);
  }
  group.count++;
  part.members.push(unit);
  part.x+=unit.x;
  part.y+=unit.y;
 }
 return [...squads.values()].map(({regions,...group})=>{
  const parts=[...regions.values()].sort((a,b)=>b.members.length-a.members.length||a.region-b.region);
  for(const part of parts){
   part.x/=part.members.length;
   part.y/=part.members.length;
  }
  return {...group,parts};
 });
}

export function partitionSquadFigures(group){
 let models=squadFigures(group.count),remaining=group.count;
 return group.parts.map(part=>{
  const count=part.members.length;
  const figureCount=Math.round(count/remaining*models);
  remaining-=count;
  models-=figureCount;
  return {...part,figureCount};
 });
}
