import {asset,sprite} from './expedition-assets.js';
import {atSupply,productionCost,productionLimit} from './expedition.js';
import {expeditionCampEra} from './expedition-camp.js';
import {drawBuildingLabel,drawBuildingFocus} from './map-building-ui.js';

export function productionPositions(camp){
 return {farm:{x:camp.x-96,y:camp.y-4},shop:{x:camp.x+96,y:camp.y-4}};
}

function drawTile(c,sheet,index,x,base,size){
 const w=sheet.naturalWidth/4,h=sheet.naturalHeight/3;
 c.drawImage(sheet,(index%4)*w,Math.floor(index/4)*h,w,h,x-size/2,base-size*.85,size,size);
}

function buildHint(c,x,y){
 c.save();
 c.translate(x,y);
 c.fillStyle='#f2d389';c.strokeStyle='#5d4730';c.lineWidth=1.5;
 c.beginPath();c.arc(0,0,8,0,Math.PI*2);c.fill();c.stroke();
 c.rotate(.55);c.fillStyle='#694c32';
 c.fillRect(-1.2,-2,2.4,7);c.fillRect(-4.3,-4.5,8,3.5);
 c.restore();
}

export function drawCamp(c,camp,p,focus){
 const era=expeditionCampEra(p),sheet=asset('expedition/buildings.webp');
 if(sheet)drawTile(c,sheet,era.chapter,camp.x,camp.y+24,144);
 else sprite(c,3,camp.x-72,camp.y-92,144,144);
 const positions=productionPositions(camp);
 for(const kind of ['farm','shop']){
  const count=p.expedition.production[kind];
  if(!count)continue;
  const {x,y}=positions[kind],farm=kind==='farm';
  const tier=count<=3?0:count<=(farm?8:6)?1:2;
  if(sheet)drawTile(c,sheet,(farm?6:9)+tier,x,y+29,84);
  if(focus?.id===kind)drawBuildingFocus(c,{id:kind,x,y},focus);
  if(count<productionLimit(kind)&&p.gold>=productionCost(p,kind)&&atSupply(p))buildHint(c,x+26,y-23);
 }
 return era.stage;
}

export function drawProductionLabels(c,camp,p){
 let bottom=camp.y;
 const positions=productionPositions(camp);
 for(const kind of ['farm','shop']){
  const count=p.expedition.production[kind];
  if(!count)continue;
  const name=(kind==='farm'?'粮田':'商店')+' ×'+count;
  const label=drawBuildingLabel(c,{...positions[kind],name},p.expedition.player,{faction:'friendly',offset:30});
  bottom=Math.max(bottom,label.y+label.height);
 }
 return bottom;
}
