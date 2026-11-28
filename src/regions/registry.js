import {northRegionEngine, NORTH} from '../region-north.js';

const positionOf=({x,y})=>({x,y});

// North's original key stays readable and writable by existing saves.
const regions=new Map([
 ['valley',{id:'valley'}],
 ['north',{id:'north',engine:northRegionEngine,legacyKey:'north',canEnter:e=>e.forts?.length===3,
  encounterVersions:[1,NORTH.configVersion]}],
]);
export const regionDefinition=id=>regions.get(id);
export const activeRegionId=e=>e?.currentRegion||'valley';
export const regionEngine=e=>regionDefinition(activeRegionId(e))?.engine;
export function regionState(e,id=activeRegionId(e)){
 const region=regionDefinition(id);
 if(!region?.engine)return id==='valley'?e:undefined;
 return region.legacyKey?e[region.legacyKey]:e.regions?.[id];
}
export function setRegionState(e,state){
 const region=regionDefinition(activeRegionId(e));
 if(region.legacyKey)e[region.legacyKey]=state;
 else (e.regions??={})[region.id]=state;
}

export function validateRegions(e){
 const active=regionDefinition(e.currentRegion);
 if(!active||active.canEnter&&!active.canEnter(e))return false;
 if(e.regions!==undefined&&(!e.regions||typeof e.regions!=='object'||Array.isArray(e.regions)))return false;
 for(const id of Object.keys(e.regions??{})){
  const region=regionDefinition(id);
  if(!region?.engine||region.legacyKey||!region.engine.validate(e.regions[id]))return false;
 }
 for(const region of regions.values()){
  if(!region.engine)continue;
  const state=regionState(e,region.id);
  if((region.legacyKey||active===region)&&!region.engine.validate(state))return false;
 }
 return true;
}
export function regionalLevelCap(e){
 let cap=0;
 for(const region of regions.values()){
  if(!region.engine)continue;
  const state=regionState(e,region.id);
  if(state?.forts.length)cap=Math.max(cap,region.engine.levelCap(state));
 }
 return cap;
}

export function createRegionRoutes(valleyPass){
 return [
  {from:'valley',to:'north',exit:valleyPass,entry:NORTH.camp,locked:'先收复河谷三处据点',
   distant:'请先前往山口要塞',message:'进入北境驿路 · 原军队与资源保留'},
  {from:'north',to:'valley',exit:NORTH.exit,entry:valleyPass,distant:'请先返回西南入口',
   message:'返回河谷 · 驿路探索与据点进度保留'},
 ].map(route=>Object.freeze({...route,entry:positionOf(route.entry)}));
}
