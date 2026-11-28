// One 96-unit grid per finite battle. Rebuild at the AI cadence and move individual
// entries only when they cross a cell, so projectile landings see current positions.
const CELL=96;
const LOCAL_CELLS=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
const TARGET_CELLS=Array.from({length:81},(_,i)=>{
 const dx=i%9-4,dy=Math.floor(i/9)-4;
 const gapX=Math.max(0,Math.abs(dx)-1)*CELL,gapY=Math.max(0,Math.abs(dy)-1)*CELL;
 return {dx,dy,minDistance:gapX*gapX+gapY*gapY};
}).sort((a,b)=>a.minDistance-b.minDistance||a.dx*a.dx+a.dy*a.dy-b.dx*b.dx-b.dy*b.dy);

export class FieldSpatial {
 constructor(width,cellProperty='fieldCell'){
  this.cellProperty=cellProperty;
  this.columns=Math.ceil(width/CELL)+1;
  this.bins=[new Map(),new Map()];
 }
 rebuild(units){
  for(const side of this.bins)side.clear();
  for(const u of units)if(u.hp>0)this.add(u);
 }
 add(u){
  const key=Math.floor(u.y/CELL)*this.columns+Math.floor(u.x/CELL);
  const bins=this.bins[u.side];
  let bucket=bins.get(key);
  if(!bucket)bins.set(key,bucket=[]);
  bucket.push(u);
  u[this.cellProperty]=key;
 }
 move(u){
  const key=Math.floor(u.y/CELL)*this.columns+Math.floor(u.x/CELL);
  if(key===u[this.cellProperty])return;
  const bins=this.bins[u.side],previous=bins.get(u[this.cellProperty]);
  if(previous){
   const index=previous.indexOf(u);
   if(index>=0)previous.splice(index,1);
   if(!previous.length)bins.delete(u[this.cellProperty]);
  }
  this.add(u);
 }
 visit(side,point,radius,visit){
  const minX=Math.max(0,Math.floor((point.x-radius)/CELL));
  const maxX=Math.min(this.columns-1,Math.floor((point.x+radius)/CELL));
  const minY=Math.floor((point.y-radius)/CELL),maxY=Math.floor((point.y+radius)/CELL);
  const bins=this.bins[side],r2=radius*radius;
  for(let x=minX;x<=maxX;x++)for(let y=minY;y<=maxY;y++){
   const bucket=bins.get(y*this.columns+x);
   if(!bucket)continue;
   for(const u of bucket){
    if(u.hp<=0)continue;
    const dx=u.x-point.x,dy=u.y-point.y,d2=dx*dx+dy*dy;
    if(d2<=r2&&visit(u,d2)===false)return;
   }
  }
 }
 // Same local-cell priority and hard neighbor budget as the formation AI.
 local(u,side,limit){
  const result=[],x=Math.floor(u.x/CELL),y=Math.floor(u.y/CELL),bins=this.bins[side];
  for(const [dx,dy] of LOCAL_CELLS){
   const cx=x+dx;
   if(cx<0||cx>=this.columns)continue;
   const bucket=bins.get((y+dy)*this.columns+cx);
   if(!bucket)continue;
   for(const other of bucket)if(other!==u&&other.hp>0){
    result.push(other);
    if(result.length===limit)return result;
   }
  }
  return result;
 }
 // 384 units = four cells. Prune cells by their actual distance from the probe.
 nearestTarget(side,point){
  const x=Math.floor(point.x/CELL),y=Math.floor(point.y/CELL),bins=this.bins[side];
  let best=null,bestD=384*384;
  for(const {dx,dy,minDistance} of TARGET_CELLS){
   if(minDistance>bestD)break;
   const cx=x+dx,cy=y+dy;
   if(cx<0||cx>=this.columns)continue;
   const rx=Math.max(cx*CELL-point.x,0,point.x-(cx+1)*CELL);
   const ry=Math.max(cy*CELL-point.y,0,point.y-(cy+1)*CELL);
   if(rx*rx+ry*ry>bestD)continue;
   const bucket=bins.get(cy*this.columns+cx);
   if(!bucket)continue;
   for(const v of bucket){
    if(v.hp<=0)continue;
    const vx=point.x-v.x,vy=point.y-v.y,d=vx*vx+vy*vy;
    if(d<bestD||(d===bestD&&(!best||v.id<best.id))){best=v;bestD=d}
   }
  }
  return best;
 }
}

// The legacy campaign shares profession rules, but uses its own movement loop.
export function visitFieldNeighbors(battle,side,point,radius,visit){
 if(battle.spatial){battle.spatial.visit(side,point,radius,visit);return}
 const r2=radius*radius;
 for(const u of battle.units){
  if(u.hp<=0||u.side!==side)continue;
  const dx=u.x-point.x,dy=u.y-point.y,d2=dx*dx+dy*dy;
  if(d2<=r2&&visit(u,d2)===false)return;
 }
}
