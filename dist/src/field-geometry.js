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
const siegeGeometry=new Map();
const hasBarrier=b=>b.terrain==='bridge'||b.site==='north-citadel';
function citadelGeometry(base){
 const key=base.width+'x'+base.height;
 if(!siegeGeometry.has(key)){
  const {width,height}=base;
  const crossings=[{top:height*.306,bottom:height*.352},{top:height*.649,bottom:height*.693}];
  siegeGeometry.set(key,{...base,bridge:{left:width*.518,right:width*.535,...crossings[0],crossings}});
 }
 return siegeGeometry.get(key);
}
const standardWideGeometry=wideGeometry(WIDE_FIELD.width,WIDE_FIELD.height);

export function fieldGeometry(b={}){
 const defaults=b.wideField?WIDE_FIELD:DEFAULT_FIELD;
 const width=Number.isFinite(b.width)&&b.width>=800?b.width:defaults.width;
 const height=Number.isFinite(b.height)&&b.height>=600?b.height:defaults.height;
 if(b.wideField||b.site==='north-citadel'||b.site==='north-pass'){
  const base=width===WIDE_FIELD.width&&height===WIDE_FIELD.height?standardWideGeometry:wideGeometry(width,height);
  return b.site==='north-citadel'?citadelGeometry(base):base;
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
export const fieldHomeZoom=field=>field.wideField?(field.site==='north-pass'?1.3:WIDE_FIELD_ZOOM):1;
export const fieldHomeY=field=>field.height*(field.wideField&&field.site==='north-pass'?.606:.5);

export function deploymentView(field={}){
 const {width,height}=fieldGeometry(field);
 const zoom=fieldHomeZoom(field);
 const viewWidth=width/zoom,viewHeight=height/zoom;
 return {x:(width-viewWidth)/2,y:fieldHomeY({...field,height})-viewHeight/2,width:viewWidth,height:viewHeight};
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
const emptyObstacles=Object.freeze([]);
const siteObstacles=new WeakMap();
function obstaclesFor(b){
 if(b.site!=='east-camp'&&b.site!=='north-pass')return emptyObstacles;
 const cached=siteObstacles.get(b);
 if(cached&&cached.width===b.width&&cached.height===b.height&&cached.site===b.site)return cached.obstacles;
 const {width:W,height:H}=fieldGeometry(b);
 const obstacles=b.site==='north-pass'?
  [{id:'pass-ridge',name:'峡谷岩壁',x:W*.354,y:H*.648,rx:W*.102,ry:H*.055}]:[
  {id:'north-ridge',name:'北岩脊',x:W*.39,y:H*.31,rx:W*.11,ry:H*.075},
  {id:'south-ridge',name:'南岩脊',x:W*.38,y:H*.77,rx:W*.095,ry:H*.062},
 ];
 siteObstacles.set(b,{width:b.width,height:b.height,site:b.site,obstacles});
 return obstacles;
}
export const FIELD_SAND_ZONES=Object.freeze([
 Object.freeze({x:.47,y:.326,rx:.19,ry:.070}),
 Object.freeze({x:.53,y:.700,rx:.16,ry:.086}),
]);
export const isDesertField=b=>b.site==='desert-approach'||b.site==='desert-citadel';
export function inFieldSand(b,point){
 if(!isDesertField(b))return false;
 const x=point.x/b.width,y=point.y/b.height;
 return FIELD_SAND_ZONES.some(zone=>((x-zone.x)/zone.rx)**2+((y-zone.y)/zone.ry)**2<=1);
}
export const inFieldForest=(b,point)=>b.terrain==='forest'&&point.y<b.height/3;

export function battlefieldSiteLayout(b={}){
 const g=fieldGeometry(b),{width:W,height:H,cx,cy,bridge}=g;
 const view=deploymentView(b);
 if(isDesertField(b)){
  const citadel=b.site==='desert-citadel';
  const lanes=[
   {id:'hard-pack',name:citadel?'赤砂要塞前垒':'干河床',y:H*.428},
   {id:'sand-road',name:citadel?'要塞南侧补给道':'南侧驿路',y:H*.598},
  ].map((lane,index)=>({...lane,x:W*.51,labelX:view.x+view.width*.74,labelY:view.y+view.height*(index?.55:.22),
   hold:{x:W*.488,y:lane.y},intercept:{x:W*.56,y:lane.y}}));
  return {site:b.site,obstacles:emptyObstacles,lanes,holdPoints:lanes.map(lane=>({id:lane.id,name:lane.name,...lane.hold}))};
 }
 if(b.site==='east-camp'){
  const obstacles=obstaclesFor(b);
  const lanes=[
   {id:'road',name:'驿道口',x:W*.54,y:H*.47,labelX:view.x+view.width*.73,labelY:view.y+view.height*.26,hold:{x:W*.495,y:H*.48},intercept:{x:W*.565,y:H*.46}},
   {id:'south-foot',name:'南侧山脚',x:W*.54,y:H*.63,labelX:view.x+view.width*.76,labelY:view.y+view.height*.59,hold:{x:W*.485,y:H*.63},intercept:{x:W*.565,y:H*.64}},
  ];
  return {site:'east-camp',obstacles,lanes,holdPoints:[
   {id:'road-bend',name:'驿道口',x:lanes[0].hold.x,y:lanes[0].hold.y},
   {id:'south-edge',name:'南侧山脚',x:lanes[1].hold.x,y:lanes[1].hold.y},
  ]};
 }
 if(hasBarrier(b)){
  const citadel=b.site==='north-citadel';
  const crossings=bridge.crossings??[bridge];
  const mainY=(crossings[0].top+crossings[0].bottom)/2;
  const lanes=[
   {id:citadel?'breach':'main-bridge',name:citadel?'北缺口':'主桥口',x:citadel?(bridge.left+bridge.right)/2:cx,y:mainY,labelX:view.x+view.width*.72,labelY:view.y+view.height*.32,hold:{x:riverEdge(bridge,-1,mainY)-65,y:mainY},intercept:{x:citadel?bridge.right+70:cx+35,y:mainY}},
  ];
  if(crossings[1]){
   const fordY=(crossings[1].top+crossings[1].bottom)/2;
   lanes.push({id:citadel?'south-gate':'south-ford',name:citadel?'南正门':'南侧浅滩',x:citadel?(bridge.left+bridge.right)/2:cx,y:fordY,labelX:view.x+view.width*.72,labelY:Math.min(view.y+view.height*.78,fordY),hold:{x:citadel?bridge.left-60:riverEdge(bridge,1,fordY)+65,y:fordY},intercept:{x:citadel?bridge.right+70:cx+35,y:fordY}});
  }
  return {site:b.site||null,obstacles:obstaclesFor(b),lanes,holdPoints:lanes.map(l=>({id:l.id,name:l.name,x:l.hold.x,y:l.hold.y}))};
 }
 const northY=b.terrain==='forest'?Math.min(view.y+view.height*.34,g.forestY-55):view.y+view.height*.34,southY=view.y+view.height*.66;
 const lanes=[
  {id:'north-flank',name:b.terrain==='forest'?'北林通道':'北翼阵线',x:cx+W*.03,y:northY,labelX:view.x+view.width*.73,labelY:view.y+view.height*.29,hold:{x:cx-65,y:northY},intercept:{x:cx+W*.05,y:northY}},
  {id:'south-flank',name:'南翼阵线',x:cx+W*.03,y:southY,labelX:view.x+view.width*.73,labelY:view.y+view.height*.63,hold:{x:cx-65,y:southY},intercept:{x:cx+W*.05,y:southY}},
 ];
 return {site:b.site||null,obstacles:obstaclesFor(b),lanes,holdPoints:lanes.map(l=>({id:l.id,name:l.name,x:l.hold.x,y:l.hold.y}))};
}
function pointInsideObstacle(obs,p,pad=0){
 const rx=obs.rx+pad,ry=obs.ry+pad;
 const dx=(p.x-obs.x)/rx,dy=(p.y-obs.y)/ry;
 return dx*dx+dy*dy<1-EDGE_EPSILON;
}
function segmentClearsObstacle(obs,from,to,pad=0){
 const rx=obs.rx+pad,ry=obs.ry+pad;
 const ax=(from.x-obs.x)/rx,ay=(from.y-obs.y)/ry;
 const bx=(to.x-obs.x)/rx,by=(to.y-obs.y)/ry;
 const dx=bx-ax,dy=by-ay,lenSq=dx*dx+dy*dy;
 const t=lenSq<1e-12?0:clamp(-(ax*dx+ay*dy)/lenSq,0,1);
 const px=ax+dx*t,py=ay+dy*t;
 return px*px+py*py>=1-EDGE_EPSILON;
}
function pushOutOfObstacles(b,p){
 const obstacles=obstaclesFor(b);
 for(const obs of obstacles){
  if(!pointInsideObstacle(obs,p,6))continue;
  const rx=obs.rx+8,ry=obs.ry+8;
  let nx=(p.x-obs.x)/rx,ny=(p.y-obs.y)/ry;
  const len=Math.hypot(nx,ny);
  if(len<1e-6){nx=0;ny=1}else{nx/=len;ny/=len}
  p.x=obs.x+nx*rx;p.y=obs.y+ny*ry;
 }
 return p;
}
function obstacleWaypoint(obstacles,from,to){
 for(const obs of obstacles){
  if(segmentClearsObstacle(obs,from,to,4))continue;
  const ox=obs.rx+34,oy=obs.ry+34;
  // Outer bounding corners guarantee tangent-clear sightlines around convex ellipses.
  const corners=[
   {x:obs.x-ox,y:obs.y-oy},{x:obs.x+ox,y:obs.y-oy},
   {x:obs.x-ox,y:obs.y+oy},{x:obs.x+ox,y:obs.y+oy},
   {x:obs.x,y:obs.y-oy-12},{x:obs.x,y:obs.y+oy+12},
  ];
  const valid=corners.filter(pt=>
   distance(from,pt)>10&&obstacles.every(o=>!pointInsideObstacle(o,pt,4))&&segmentClearsObstacle(obs,from,pt,2)
  );
  if(!valid.length)continue;
  const direct=valid.filter(pt=>segmentClearsObstacle(obs,pt,to,2));
  const pool=direct.length?direct:valid;
  return pool.sort((a,b)=>(distance(from,a)+distance(a,to))-(distance(from,b)+distance(b,to)))[0];
 }
 return null;
}
export function enforceFieldBounds(b,u){
 Object.assign(u,clampFieldPoint(b,u));
 if(obstaclesFor(b).length){
  pushOutOfObstacles(b,u);
  Object.assign(u,clampFieldPoint(b,u));
 }
 if(hasBarrier(b)){
  const {bridge}=fieldGeometry(b),x=riverX(bridge,u);
  if(x>bridge.left&&x<bridge.right){
   const crossing=nearestCrossing(bridge,u.y);
   u.y=clamp(u.y,crossing.top,crossing.bottom);
   u.x=x+riverShift(bridge,u.y);
  }
 }
 return u;
}
// A legal endpoint alone is insufficient: a long step must not cut across river water or rock ridges.
export function fieldSegmentAllowed(b,from,to){
 if(hasBarrier(b)&&!riverSegmentAllowed(fieldGeometry(b).bridge,from,to))return false;
 const obstacles=obstaclesFor(b);
 return obstacles.every(obs=>segmentClearsObstacle(obs,from,to,2));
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
 if(inFieldForest(b,u))speed*=.75;
 if(inFieldSand(b,u))speed*=u.tactic==='charge'?.55:.75;
 const river=hasBarrier(b);
 const obstacles=obstaclesFor(b);
 let target=enforceFieldBounds(b,{x:goal.x,y:goal.y});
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
 if(obstacles.length){
  const detour=obstacleWaypoint(obstacles,u,target);
  if(detour)target=enforceFieldBounds(b,detour);
 }
 const dx=target.x-u.x,dy=target.y-u.y,d=Math.hypot(dx,dy),step=Math.min(Math.max(0,speed*dt),Math.max(0,d-(target.x===goal.x&&target.y===goal.y?arrival:0)));
 const next=d?{x:u.x+dx/d*step,y:u.y+dy/d*step}:{x:u.x,y:u.y};
 if(river&&!riverSegmentAllowed(r,u,next)){u.walking=false;return 0}
 if(obstacles.length&&obstacles.some(obs=>!segmentClearsObstacle(obs,u,next,2))){
  pushOutOfObstacles(b,next);
  if(obstacles.some(obs=>pointInsideObstacle(obs,next,2))){u.walking=false;return 0}
 }
 const actual=Math.hypot(next.x-u.x,next.y-u.y);Object.assign(u,next);u.walking=actual>0;
 if(u.walking){
  b.spatial?.move(u);
  if(u.type===37)b.chapter6BannerGrid?.move(u);
  if(u.type===35)u.gunSetup=0;
 }
 return actual;
}
