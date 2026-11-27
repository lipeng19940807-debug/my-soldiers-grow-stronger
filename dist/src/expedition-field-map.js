import {battlefieldLandscape} from './expedition-assets.js';
import {drawObjectiveMap} from './field-objective-art.js';
import {cameraView} from './field-camera.js';
import {battlefieldSiteLayout,fieldGeometry,reinforcementArea,riverEdge} from './field-geometry.js';
import {treeHas} from './tree-progression.js';

const columns=40,rows=20;
const unitMapCache=new WeakMap();

function unitTiles(battle){
 let cache=unitMapCache.get(battle);
 if(cache&&battle.time-cache.time<.12)return cache.tiles;
 if(!cache){
  cache={time:0,tiles:new Uint8Array(columns*rows)};
  unitMapCache.set(battle,cache);
 }
 const {tiles}=cache;
 tiles.fill(0);
 for(const unit of battle.units){
  if(unit.hp<=0)continue;
  const col=Math.min(columns-1,Math.max(0,Math.floor(unit.x/battle.width*columns)));
  const row=Math.min(rows-1,Math.max(0,Math.floor(unit.y/battle.height*rows)));
  tiles[row*columns+col]|=unit.side?2:1;
 }
 cache.time=battle.time;
 return tiles;
}

export function drawFieldMap(canvas,battle,camera){
 const width=canvas.clientWidth,height=canvas.clientHeight;
 if(!width||!height)return;
 const dpr=Math.min(globalThis.devicePixelRatio||1,2);
 if(canvas.width!==Math.round(width*dpr)||canvas.height!==Math.round(height*dpr)){
  canvas.width=Math.round(width*dpr);
  canvas.height=Math.round(height*dpr);
 }
 const c=canvas.getContext('2d');
 const sx=width/battle.width,sy=height/battle.height;
 c.setTransform(dpr,0,0,dpr,0,0);
 const landscape=battlefieldLandscape(battle);
 if(landscape)c.drawImage(landscape,0,0,width,height);
 else{c.fillStyle='#77694b';c.fillRect(0,0,width,height)}
 c.fillStyle='#0c1e23a3';
 c.fillRect(0,0,width,height);

 if(battle.terrain==='bridge'){
  const {bridge}=fieldGeometry(battle);
  c.strokeStyle='#9de3d2';c.lineWidth=1;
  for(const {top,bottom} of bridge.crossings??[bridge]){
   const y=(top+bottom)/2;
   c.beginPath();
   c.moveTo(riverEdge(bridge,-1,y)*sx-1,y*sy);
   c.lineTo(riverEdge(bridge,1,y)*sx+1,y*sy);
   c.stroke();
  }
 }
 const siteLayout=battlefieldSiteLayout(battle);
 if(siteLayout.obstacles.length){
  c.fillStyle='#5c5646b8';c.strokeStyle='#c9be9e90';c.lineWidth=.8;
  for(const obs of siteLayout.obstacles){
   c.beginPath();c.ellipse(obs.x*sx,obs.y*sy,obs.rx*sx,obs.ry*sy,0,0,Math.PI*2);c.fill();c.stroke();
  }
 }
 if(treeHas(battle.profile,'B02')){
  const area=reinforcementArea(battle,1);
  if(area){
   c.strokeStyle='#ff9e7e';c.lineWidth=1;
   c.strokeRect(area.left*sx,area.top*sy,(area.right-area.left)*sx,(area.bottom-area.top)*sy);
  }
 }
 const tiles=unitTiles(battle);
 for(let i=0;i<tiles.length;i++){
  if(!tiles[i])continue;
  const x=(i%columns+.5)*width/columns,y=(Math.floor(i/columns)+.5)*height/rows;
  for(const [side,color] of [[1,'#8bdbff'],[2,'#ff9780']]){
   if(!(tiles[i]&side))continue;
   c.fillStyle=color;c.strokeStyle='#132325';c.lineWidth=.75;
   c.beginPath();c.arc(x+(tiles[i]===3?(side===1?-1:1):0),y,1.65,0,Math.PI*2);
   c.fill();c.stroke();
  }
 }
 drawObjectiveMap(c,battle.objectives,sx,sy);
 if(battle.rally){
  const x=battle.rally.x*sx,y=battle.rally.y*sy;
  c.strokeStyle='#fff1aa';c.lineWidth=1.35;
  c.beginPath();c.arc(x,y,3.4,0,Math.PI*2);c.stroke();
 }
 const view=cameraView(camera,battle);
 c.fillStyle='#e3f3ce20';c.strokeStyle='#f8ecc4';c.lineWidth=1.25;
 const x=view.x*sx,y=view.y*sy,w=view.width*sx,h=view.height*sy;
 c.fillRect(x,y,w,h);
 c.strokeRect(x+.65,y+.65,w-1.3,h-1.3);
}
