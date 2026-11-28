import {visitFieldNeighbors} from './field-spatial.js';

export const siegeSites=new Set(['north-pass','north-citadel','desert-citadel']);
const siteIds={'north-watch':'east-camp','north-pass':'north-pass','north-citadel':'north-citadel'};
export function encounterSite(encounter){
 if(encounter.region==='desert')return encounter.targetId==='desert-citadel'?'desert-citadel':'desert-approach';
 return Object.hasOwn(siteIds,encounter.targetId)?siteIds[encounter.targetId]:null;
}

export function encounterUsesTactics(encounter){
 return encounter.kind==='frontier'||(encounter.kind==='fort'&&encounter.targetId!=='fort1')||
  (encounter.region==='desert'&&encounter.targetId==='desert-convoy');
}

const defences={
 'north-pass':[[.558,.481,'stone',1],[.559,.809,'wood',1],[.418,.481,'wood',null]],
 'desert-citadel':[[.548,.428,'stone',1],[.575,.598,'stone',1],[.473,.598,'wood',null]],
 'north-citadel':[[.560,.329,'wood',1],[.566,.671,'stone',1],[.467,.671,'stone',null]],
};
export function siteCovers(battle){
 return (Object.hasOwn(defences,battle.site)?defences[battle.site]:[]).map(([x,y,material,owner],id)=>{
  const hp=material==='stone'?336:260;
  return {id,x:x*battle.width,y:y*battle.height,material,owner,preset:true,hp,maxHp:hp};
 });
}
export const canUseCover=(cover,side)=>cover.owner==null||cover.owner===side;
export const isDemolisher=unit=>unit.type===9||unit.type===19;
export const isCoverBomber=unit=>unit.type===7||unit.type===31||unit.type===35;

export function damageFortification(battle,cover,amount,source,y){
 if(cover.hp<=0||amount<=0)return 0;
 const absorbed=Math.min(cover.hp,amount);
 cover.hp-=absorbed;
 battle.pushHighlight({kind:'coverHit',coverId:cover.id,x:cover.x,y:cover.y,
  hitY:Math.max(cover.y-34,Math.min(cover.y+34,y??cover.y)),demolition:y===undefined,fromSide:source.side,hp:cover.hp,
  maxHp:cover.maxHp,material:cover.material,life:1.1,duration:1.1});
 if(cover.hp<=0){
  battle.pushHighlight({kind:'coverBreak',x:cover.x,y:cover.y,material:cover.material,life:.95,duration:.95});
  battle.triggerShake(3,.14);
  battle.pushAudio('shatter',1);
 }else battle.pushAudio('block',.85);
 return absorbed;
}

export function blastFortifications(battle,source,point,radius,multiplier=1){
 for(const cover of battle.covers){
  if(!cover.preset||cover.owner===source.side||(cover.x-point.x)**2+(cover.y-point.y)**2>radius**2)continue;
  damageFortification(battle,cover,source.atk*(cover.material==='stone'?.85:1.55)*multiplier,source);
 }
}

export function shakeMorale(battle,side,point){
 let affected=false;
 visitFieldNeighbors(battle,side,point,200,unit=>{
  unit.shakenUntil=battle.time+2.5;
  affected=true;
 });
 if(affected)battle.pushHighlight?.({kind:'morale',x:point.x,y:point.y,side,life:1,duration:1});
}

// Assign paths on AI ticks, keeping per-soldier movement free of formation scans.
export function updateSiegeOrders(battle){
 if(!battle.enemyTactics)return;
 const points=battle.objectives;
 if(points.length<2)return;
 const shieldCount=points.map(point=>{
  let count=0;
  visitFieldNeighbors(battle,0,point,360,u=>{
   if(u.kind==='shield'||[10,18,23,26].includes(u.type))count++;
  });
  return count;
 });
 const flank=shieldCount[1]<=shieldCount[0]?1:0;
 const rear=battle.centers?.[0];
 for(const u of battle.units){
  if(u.side!==1||u.hp<=0)continue;
  const index=battle.enemyLanes?.get(u.id)?.laneId===points[1].id?1:0;
  if(u.type===5||u.type===27||u.type===12){
   if(u.siegeFlank===undefined)u.siegeFlank=flank;
   const crossing=points[u.siegeFlank];
   if(u.x<crossing.x-100)u.siegeCrossed=true;
   u.siegeOrder={kind:'flank',x:u.siegeCrossed?Math.max(battle.width*.08,(rear?.x??crossing.x)-180):crossing.x-135,
    y:u.siegeCrossed&&rear?.n?rear.y:crossing.y};
  }else if(u.kind==='shield'||[10,18,23,26].includes(u.type)){
   const point=points[index];
   u.siegeOrder={kind:'hold',x:point.x+(u.id%7-3)*14,y:point.y+(Math.floor(u.id/7)%7-3)*14};
  }
 }
}
