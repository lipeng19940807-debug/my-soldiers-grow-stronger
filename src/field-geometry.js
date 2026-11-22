// Logical battlefield geometry shared by simulation, tactics, rendering and input.
export const DEFAULT_FIELD=Object.freeze({width:1600,height:900});
export const EXPANDED_FIELD=Object.freeze({width:2400,height:1350});
export const WIDE_FIELD=Object.freeze({width:4320,height:2160,wideField:true});
export const WIDE_FIELD_ZOOM=1.6;
export const EXPEDITION_FIELD_CAP=600;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const EDGE_EPSILON=1e-8;

function wideGeometry(width,height){
 // Match the opening between the stone parapets and the shallow ford in the map art.
 const crossings=Object.freeze([
  Object.freeze({top:height*.450,bottom:height*.514}),
  Object.freeze({top:height*.789,bottom:height*.829}),
 ]);
 const cx=width/2,cy=height/2;
 const bridge=Object.freeze({left:width*.461,right:width*.539,...crossings[0],
  slope:-.052*width/height,centerY:cy,crossings});
 return Object.freeze({width,height,cx,cy,minX:width*.04,maxX:width*.96,minY:height*.10,
  maxY:height*.91,forestY:height/3,bridge});
}
const standardWideGeometry=wideGeometry(WIDE_FIELD.width,WIDE_FIELD.height);

export function fieldGeometry(b={}){
 const defaults=b.wideField?WIDE_FIELD:DEFAULT_FIELD;
 const width=Number.isFinite(b.width)&&b.width>=800?b.width:defaults.width;
 const height=Number.isFinite(b.height)&&b.height>=600?b.height:defaults.height;
 if(b.wideField){
  return width===WIDE_FIELD.width&&height===WIDE_FIELD.height?standardWideGeometry:wideGeometry(width,height);
 }
 const cx=width/2,cy=height/2;
 if(b.scenicField){
  // Match the walkable deck and river banks of the full-bleed bridge art.
  return {width,height,cx,cy,minX:width*.045,maxX:width*.955,minY:height*.155,
   maxY:height*.801,forestY:height/3,bridge:{left:width*.428,right:width*.560,
    top:height*.402,bottom:height*.536,slope:-.067*width/height,centerY:cy}};
 }
 return {width,height,cx,cy,minX:40,maxX:width-40,minY:50,maxY:height-50,forestY:height/3,
  bridge:{left:cx-30,right:cx+30,top:cy-95,bottom:cy+95}};
}
export function deploymentView(field={}){
 const {width,height}=fieldGeometry(field);
 const zoom=field.wideField?WIDE_FIELD_ZOOM:1;
 const viewWidth=width/zoom,viewHeight=height/zoom;
 return {x:(width-viewWidth)/2,y:(height-viewHeight)/2,width:viewWidth,height:viewHeight};
}
export function clampFieldPoint(b,p,inset=0){const g=fieldGeometry(b);return {x:clamp(p.x,g.minX+inset,g.maxX-inset),y:clamp(p.y,g.minY+inset,g.maxY-inset)}}
const riverShift=(bridge,y)=>bridge.slope?(y-bridge.centerY)*bridge.slope:0;
const riverX=(bridge,p)=>p.x-riverShift(bridge,p.y);
export function riverSide(bridge,point){
 const x=riverX(bridge,point);
 return x<bridge.left?-1:x>bridge.right?1:0;
}
export const riverEdge=(bridge,bank,y)=>(bank<0?bridge.left:bridge.right)+riverShift(bridge,y);
export function nearestCrossing(bridge,y){
 if(!bridge.crossings)return bridge;
 let nearest=null, shortest=Infinity;
 for(const crossing of bridge.crossings){
  const distance=Math.abs(y-clamp(y,crossing.top,crossing.bottom));
  if(distance<shortest){nearest=crossing;shortest=distance}
 }
 return nearest;
}
export function coverDeploymentArea(b){
 const g=fieldGeometry(b);
 if(b.wideField){
  const view=deploymentView(b);
  const top=Math.max(g.minY+45,view.y+80),bottom=Math.min(g.maxY-45,view.y+view.height-80);
  return {left:view.x+240,right:view.x+view.width*.395,top,bottom};
 }
 return {left:240,right:b.width*(b.scenicField ? .395 : .36875),
  top:b.scenicField?g.minY+45:80,bottom:b.scenicField?g.maxY-45:b.height-80};
}
export function reinforcementArea(field,side){
 if(!field.wideField)return null;
 const {width,height}=fieldGeometry(field);
 const outer=width*.117,inner=width*.174;
 return {left:side?width-inner:outer,right:side?width-outer:inner,top:height*.35,bottom:height*.65};
}
export function enforceFieldBounds(b,u){
 Object.assign(u,clampFieldPoint(b,u));
 if(b.terrain==='bridge'){
  const {bridge}=fieldGeometry(b),x=riverX(bridge,u);
  if(x>bridge.left&&x<bridge.right){
   const crossing=nearestCrossing(bridge,u.y);
   u.y=clamp(u.y,crossing.top,crossing.bottom);
   u.x=x+riverShift(bridge,u.y);
  }
 }
 return u;
}
// A legal endpoint alone is insufficient: a long step must not cut across river water.
export function fieldSegmentAllowed(b,from,to){
 return b.terrain!=='bridge'||riverSegmentAllowed(fieldGeometry(b).bridge,from,to);
}
function riverSegmentAllowed(bridge,from,to){
 const a=riverX(bridge,from),z=riverX(bridge,to),dx=z-a;
 if(Math.max(a,z)<=bridge.left+EDGE_EPSILON||Math.min(a,z)>=bridge.right-EDGE_EPSILON)return true;
 let y1=from.y,y2=to.y;
 if(Math.abs(dx)>=1e-9){
  const atLeft=(bridge.left-a)/dx,atRight=(bridge.right-a)/dx;
  const entry=Math.max(0,Math.min(atLeft,atRight)),exit=Math.min(1,Math.max(atLeft,atRight));
  y1=from.y+(to.y-from.y)*entry;
  y2=from.y+(to.y-from.y)*exit;
 }
 const top=Math.min(y1,y2),bottom=Math.max(y1,y2);
 if(!bridge.crossings)return top>=bridge.top-EDGE_EPSILON&&bottom<=bridge.bottom+EDGE_EPSILON;
 return bridge.crossings.some(channel=>top>=channel.top-EDGE_EPSILON&&bottom<=channel.bottom+EDGE_EPSILON);
}

const bridgeBank=(bridge,point)=>{
 const x=riverX(bridge,point);
 return x<=bridge.left+EDGE_EPSILON?-1:x>=bridge.right-EDGE_EPSILON?1:0;
};
const bankPoint=(bridge,bank,y)=>({x:riverEdge(bridge,bank,y),y});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function wideBridgeWaypoint(bridge,from,to){
 const startBank=bridgeBank(bridge,from),endBank=bridgeBank(bridge,to);
 if(!startBank&&!endBank){
  // Between different crossings, leave the water on the nearer bank and re-enter at the destination.
  const west=bankPoint(bridge,-1,from.y),east=bankPoint(bridge,1,from.y);
  const westEnd=bankPoint(bridge,-1,to.y),eastEnd=bankPoint(bridge,1,to.y);
  return distance(from,west)+distance(west,westEnd)+distance(westEnd,to)
    <=distance(from,east)+distance(east,eastEnd)+distance(eastEnd,to)?west:east;
 }
 if(!startBank||!endBank){
  const inside=startBank?to:from,outside=startBank?from:to;
  const crossing=nearestCrossing(bridge,inside.y);
  return bankPoint(bridge,startBank||endBank,clamp(outside.y,crossing.top+5,crossing.bottom-5));
 }

 // Compare a safe route through each opening, taking approach, crossing and exit distances into account.
 let shortest=Infinity,waypoint=to;
 for(const crossing of bridge.crossings){
  const entry=bankPoint(bridge,startBank,clamp(from.y,crossing.top+5,crossing.bottom-5));
  const exit=bankPoint(bridge,endBank,clamp(to.y,crossing.top+5,crossing.bottom-5));
  const approach=distance(from,entry);
  const length=approach+distance(entry,exit)+distance(exit,to);
  if(length<shortest){
   shortest=length;
   waypoint=approach>EDGE_EPSILON?entry:exit;
  }
 }
 return waypoint;
}
export function moveFieldUnit(b,u,goal,dt,speed,arrival=0){
 const g=fieldGeometry(b),r=g.bridge;
 const river=b.terrain==='bridge';
 let target=enforceFieldBounds(b,{...goal});
 if(river&&!riverSegmentAllowed(r,u,target)){
  if(r.crossings)target=wideBridgeWaypoint(r,u,target);
  else{
   // First reach this bank's bridge entrance, then cross within the corridor.
   // A single tick stops at the waypoint even if it has unused movement budget.
   const ux=riverX(r,u),y=clamp(u.y,r.top+5,r.bottom-5);
   const atEntrance=u.y>=r.top&&u.y<=r.bottom;
   let bank=riverX(r,target)<g.cx?-1:1;
   if(ux<r.left-1e-8||ux<=r.left+1e-8&&!atEntrance)bank=-1;
   else if(ux>r.right+1e-8||ux>=r.right-1e-8&&!atEntrance)bank=1;
   target=bankPoint(r,bank,y);
  }
 }
 const dx=target.x-u.x,dy=target.y-u.y,d=Math.hypot(dx,dy),step=Math.min(Math.max(0,speed*dt),Math.max(0,d-(target.x===goal.x&&target.y===goal.y?arrival:0)));
 const next=d?{x:u.x+dx/d*step,y:u.y+dy/d*step}:{x:u.x,y:u.y};
 if(river&&!riverSegmentAllowed(r,u,next)){u.walking=false;return 0}
 const actual=Math.hypot(next.x-u.x,next.y-u.y);Object.assign(u,next);u.walking=actual>0;return actual;
}
