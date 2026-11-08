// Logical battlefield geometry shared by simulation, tactics, rendering and input.
export const DEFAULT_FIELD=Object.freeze({width:1600,height:900});
export const EXPANDED_FIELD=Object.freeze({width:2400,height:1350});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function fieldGeometry(b={}){const width=Number.isFinite(b.width)&&b.width>=800?b.width:1600,height=Number.isFinite(b.height)&&b.height>=600?b.height:900,cx=width/2,cy=height/2;return {width,height,cx,cy,minX:40,maxX:width-40,minY:50,maxY:height-50,forestY:height/3,bridge:{left:cx-30,right:cx+30,top:cy-95,bottom:cy+95}}}
export function clampFieldPoint(b,p,inset=0){const g=fieldGeometry(b);return {x:clamp(p.x,g.minX+inset,g.maxX-inset),y:clamp(p.y,g.minY+inset,g.maxY-inset)}}
export function enforceFieldBounds(b,u){Object.assign(u,clampFieldPoint(b,u));const {bridge}=fieldGeometry(b);if(b.terrain==='bridge'&&u.x>bridge.left&&u.x<bridge.right)u.y=clamp(u.y,bridge.top,bridge.bottom);return u}
// A legal endpoint alone is insufficient: a long step must not cut across river water.
export function fieldSegmentAllowed(b,from,to){
 if(b.terrain!=='bridge')return true;
 const {bridge:r}=fieldGeometry(b),dx=to.x-from.x;
 if(Math.max(from.x,to.x)<=r.left||Math.min(from.x,to.x)>=r.right)return true;
 if(Math.abs(dx)<1e-9)return Math.min(from.y,to.y)>=r.top-1e-8&&Math.max(from.y,to.y)<=r.bottom+1e-8;
 const entry=Math.max(0,Math.min((r.left-from.x)/dx,(r.right-from.x)/dx)),exit=Math.min(1,Math.max((r.left-from.x)/dx,(r.right-from.x)/dx));
 const y1=from.y+(to.y-from.y)*entry,y2=from.y+(to.y-from.y)*exit;
 return Math.min(y1,y2)>=r.top-1e-8&&Math.max(y1,y2)<=r.bottom+1e-8;
}
export function moveFieldUnit(b,u,goal,dt,speed,arrival=0){
 const g=fieldGeometry(b),r=g.bridge;let target=enforceFieldBounds(b,{...goal});
 if(!fieldSegmentAllowed(b,u,target)){
  // First reach this bank's bridge entrance, then cross within the corridor.
  // A single tick stops at the waypoint even if it has unused movement budget.
  if(u.x<r.left-1e-8||u.x<=r.left&& (u.y<r.top||u.y>r.bottom))target={x:r.left,y:clamp(u.y,r.top+5,r.bottom-5)};
  else if(u.x>r.right+1e-8||u.x>=r.right&&(u.y<r.top||u.y>r.bottom))target={x:r.right,y:clamp(u.y,r.top+5,r.bottom-5)};
  else target={x:target.x<g.cx?r.left:r.right,y:clamp(target.y,r.top+5,r.bottom-5)};
 }
 const dx=target.x-u.x,dy=target.y-u.y,d=Math.hypot(dx,dy),step=Math.min(Math.max(0,speed*dt),Math.max(0,d-(target.x===goal.x&&target.y===goal.y?arrival:0)));
 const next=d?{x:u.x+dx/d*step,y:u.y+dy/d*step}:{x:u.x,y:u.y};
 if(!fieldSegmentAllowed(b,u,next)){u.walking=false;return 0}
 const actual=Math.hypot(next.x-u.x,next.y-u.y);Object.assign(u,next);u.walking=actual>0;return actual;
}
