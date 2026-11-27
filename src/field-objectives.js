import {visitFieldNeighbors} from './field-spatial.js';
import {effectiveSquadOrder,receivesRally} from './field-command.js';
import {battlefieldSiteLayout,fieldGeometry,riverEdge} from './field-geometry.js';

export const CAPTURE_RADIUS=140;
export const CONTROL_RADIUS=240;
export const CAPTURE_SECONDS=3;

export function fieldObjectives(b){
 const {lanes}=battlefieldSiteLayout(b);
 const {bridge,cx}=fieldGeometry(b);
 return lanes.map((lane,index)=>{
  let x=cx,y=lane.y;
  if(b.site==='east-camp')({x,y}=lane.hold);
  else if(b.terrain==='bridge'){
   // Each route has a flag at one mouth. The wide map gives each side a nearer flag.
   const bank=index===0?-1:1;
   x=riverEdge(bridge,bank,y)-bank*20;
  }
  return {id:lane.id,name:lane.name,x,y,owner:null,challenger:null,heldSeconds:0,balance:0};
 });
}

// Sample at the end of movement: moved, swapped and newly fallen soldiers have their current positions/HP.
export function advanceObjectives(b,dt){
 for(const point of b.objectives){
  visitFieldNeighbors(b,0,point,CAPTURE_RADIUS,()=>{point.balance++});
  visitFieldNeighbors(b,1,point,CAPTURE_RADIUS,()=>{point.balance--});
  const leader=point.balance===0?null:point.balance>0?0:1;
  point.balance=0;
  if(leader===null||leader===point.owner){
   point.challenger=null;
   point.heldSeconds=0;
   continue;
  }
  if(point.challenger!==leader)point.heldSeconds=0;
  point.challenger=leader;
  point.heldSeconds+=dt;
  if(point.heldSeconds+1e-9>=CAPTURE_SECONDS){
   point.owner=leader;
   point.challenger=null;
   point.heldSeconds=0;
  }
 }
}
function hasLocalControl(b,unit){
 for(const point of b.objectives){
  if(point.owner!==unit.side)continue;
  const dx=unit.x-point.x,dy=unit.y-point.y;
  if(dx*dx+dy*dy<=CONTROL_RADIUS*CONTROL_RADIUS)return true;
 }
 return false;
}
export function fieldAttackRange(b,unit){
 return unit.ranged&&hasLocalControl(b,unit)?unit.range*1.12:unit.range;
}
const bridgeDefenders=new Set([2,10,18,23,26]);
function bracesAtCrossing(b,source,target){
 if(b.terrain!=='bridge'||!bridgeDefenders.has(target.type))return false;
 const forward=(source.x-target.x)*(target.side===0?1:-1);
 if(forward<=0||Math.abs(source.y-target.y)>forward)return false;
 const {bridge}=fieldGeometry(b);
 const nearMouth=crossing=>target.y>=crossing.top-30&&target.y<=crossing.bottom+30;
 if(!(bridge.crossings?bridge.crossings.some(nearMouth):nearMouth(bridge)))return false;
 return Math.min(Math.abs(target.x-riverEdge(bridge,-1,target.y)),
  Math.abs(target.x-riverEdge(bridge,1,target.y)))<=100;
}
export function terrainDamageFactor(b,source,target,options){
 if(target.walking||target.stagger>0||target.tactic==='charge'||target.tactic==='wounded')return 1;
 if(target.side===0&&(b.fullAssault||receivesRally(b,target)&&!target.rallyArrived))return 1;
 const order=effectiveSquadOrder(b,target);
 if(order&&(order.kind!=='hold'||(order.x-target.x)**2+(order.y-target.y)**2>175**2))return 1;
 const local=hasLocalControl(b,target)?.9:1;
 // Splash, explosions and burning can break a packed shield line from any direction.
 const areaHit=options.burn||options.blast||source.type===7||source.type===31||source.type===33;
 return local*(!areaHit&&bracesAtCrossing(b,source,target)?.9:1);
}
