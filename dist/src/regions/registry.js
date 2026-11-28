import {northRegionEngine, NORTH} from '../region-north.js';
import {desertRegionEngine, DESERT, NORTH_DESERT_EXIT} from '../region-desert.js';

const positionOf=({x,y})=>({x,y});

// North's original key stays readable and writable by existing saves.
const regions=new Map([
 ['valley',{id:'valley',name:'河谷'}],
 ['north',{id:'north',name:NORTH.name,engine:northRegionEngine,legacyKey:'north',canEnter:e=>e.forts?.length===3,
  encounterVersions:[1,NORTH.configVersion]}],
 ['desert',{id:'desert',name:DESERT.name,engine:desertRegionEngine,
  canEnter:e=>Array.isArray(e.north?.forts)&&e.north.forts.includes(NORTH.boss.id),
  encounterVersions:[1,DESERT.configVersion]}],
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
  if(!region?.engine||region.legacyKey||(region.canEnter&&!region.canEnter(e))||!region.engine.validate(e.regions[id]))return false;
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
  {from:'north',to:'desert',exit:NORTH_DESERT_EXIT,entry:DESERT.camp,locked:'攻克北境要塞后开放赤沙焦土',
   distant:'请先前往北境东北山口',message:'进入赤沙焦土 · 原军队与资源保留'},
  {from:'desert',to:'north',exit:DESERT.exit,entry:NORTH_DESERT_EXIT,distant:'请先返回赤沙西南入口',
   message:'返回北境驿路 · 赤沙探索与据点进度保留'},
 ].map(route=>Object.freeze({...route,name:regionDefinition(route.to).name,entry:Object.freeze(positionOf(route.entry))}));
}
