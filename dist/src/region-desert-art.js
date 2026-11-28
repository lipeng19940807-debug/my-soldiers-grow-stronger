import {DESERT} from './region-desert.js';
import {regionState} from './regions/registry.js';
import {armySummary,getWorldEntities} from './expedition.js';
import {worldTransform} from './expedition-art.js';
import {asset,sprite} from './expedition-assets.js';
import {drawPatrol} from './map-patrol-art.js';

const {width,height,cell}=DESERT;
const ink='#583524',blue='#386684',sand='#dfaa73';
let ground,fog,fogKey;

function disc(c,x,y,r,color){
 c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
}
function label(c,text,x,y,color=ink){
 c.font='bold 16px sans-serif';c.textAlign='center';
 const w=c.measureText(text).width+16;
 c.fillStyle=color;c.fillRect(x-w/2,y-19,w,26);
 c.fillStyle='#fff0ca';c.fillText(text,x,y);
}
function road(c,points,color,lineWidth){
 c.beginPath();
 for(const [i,p] of points.entries())if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);
 c.lineCap='round';c.lineJoin='round';c.strokeStyle=color;c.lineWidth=lineWidth;c.stroke();
}
function groundLayer(){
 const art=asset('expedition/desert-world.jpg');
 if(!art)return null;
 if(ground)return ground;
 ground=document.createElement('canvas');ground.width=width;ground.height=height;
 const c=ground.getContext('2d');c.drawImage(art,0,0,width,height);
 for(const z of DESERT.slowZones){
  c.save();c.beginPath();c.rect(z.x,z.y,z.width,z.height);c.clip();
  const shade=c.createLinearGradient(z.x,z.y,z.x,z.y+z.height);
  shade.addColorStop(0,'#af624e30');
  shade.addColorStop(.16,'#883c296e');
  shade.addColorStop(.84,'#883c296e');
  shade.addColorStop(1,'#af624e30');
  c.fillStyle=shade;c.fillRect(z.x,z.y,z.width,z.height);
  for(let y=z.y+8;y<z.y+z.height;y+=12){
   c.beginPath();c.moveTo(z.x,y);c.bezierCurveTo(z.x+z.width*.35,y-14,z.x+z.width*.72,y+12,z.x+z.width,y-3);
   c.strokeStyle='#efb17944';c.lineWidth=2;c.stroke();
  }
  c.restore();label(c,'流沙 · 行军减速',z.x+z.width/2,z.y+z.height-18);
 }
 for(const {id,points} of DESERT.roads){
  road(c,points,'#975c3e80',31);road(c,points,'#f5d393',22);
  if(id==='desert-convoy-road'){c.setLineDash([10,12]);road(c,points,'#b26f49',2);c.setLineDash([]);}
 }
 for(const o of DESERT.obstacles){
  if(o.type==='circle'){
   disc(c,o.x+6,o.y+6,o.r,'#482c265f');disc(c,o.x,o.y,o.r,'#8b5340');disc(c,o.x-7,o.y-13,o.r*.83,'#b77450');
  }else{
   c.fillStyle='#784b3c';c.fillRect(o.x,o.y,o.width,o.height);
   c.strokeStyle='#d29861';c.lineWidth=3;c.strokeRect(o.x+5,o.y+5,o.width-10,o.height-10);
  }
 }
 return ground;
}
function fogLayer(state){
 const key=state.explored.join(',');
 if(fog&&key===fogKey)return fog;
 fogKey=key;fog??=document.createElement('canvas');fog.width=width;fog.height=height;
 const c=fog.getContext('2d');c.fillStyle='#d5a378';c.fillRect(0,0,width,height);
 c.globalCompositeOperation='destination-out';
 for(const id of state.explored){
  const columns=Math.ceil(width/cell),x=id%columns*cell+cell/2,y=Math.floor(id/columns)*cell+cell/2;
  const g=c.createRadialGradient(x,y,54,x,y,95);
  g.addColorStop(0,'#000');g.addColorStop(1,'transparent');
  c.fillStyle=g;c.fillRect(x-95,y-95,190,190);
 }
 c.globalCompositeOperation='source-over';
 return fog;
}
function pin(c,e,player){
 const {x,y}=e;
 if(e.kind==='exit'||e.kind==='event'){
  disc(c,x,y,22,e.kind==='exit'?blue:'#956140');
  label(c,e.kind==='exit'?'↗':'?',x,y+5,e.kind==='exit'?blue:'#956140');
 }else if(e.convoy){
  const convoy=asset('expedition/desert-convoy.png');
  if(convoy)c.drawImage(convoy,x-52,y-57,104,96);
  else disc(c,x,y,25,'#aa5236');
 }else if(e.beaconRadius){
  const beacon=asset('expedition/desert-beacon.png');
  disc(c,x,y,46,e.occupied?'#42788c85':'#a65c3460');
  if(beacon){
   if(!e.occupied)c.globalAlpha=.65;
   c.drawImage(beacon,x-47,y-72,94,108);c.globalAlpha=1;
  }else sprite(c,4,x-48,y-63,96,96);
 }else sprite(c,e.kind==='camp'||e.cleared?3:4,x-54,y-69,108,108);
 const state=e.beaconRadius?(e.occupied?' · 已点燃':' · 待点燃'):e.cleared?' · 已攻克':'';
 const nearPlayer=Math.abs(x-player.x)<142&&Math.abs(y-player.y)<25;
 label(c,e.name+state,x,y+(nearPlayer?76:46),e.connected?blue:ink);
}
export function drawDesert(canvas,p,{time=0,target=null,overview=false}={}){
 const t=worldTransform(canvas,p,{overview}),dpr=Math.min(globalThis.devicePixelRatio||1,2);
 if(canvas.width!==Math.round(t.w*dpr)||canvas.height!==Math.round(t.h*dpr)){
  canvas.width=t.w*dpr;canvas.height=t.h*dpr;
 }
 const c=canvas.getContext('2d'),state=regionState(p.expedition);
 c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle=sand;c.fillRect(0,0,t.w,t.h);
 c.scale(t.scale,t.scale);c.translate(-t.x,-t.y);
 const layer=groundLayer();if(layer)c.drawImage(layer,0,0);
 for(const e of getWorldEntities(p)){
  if(!e.visible||e.kind==='patrol'&&!e.alive||e.kind==='event'&&e.claimed)continue;
  if(e.kind==='patrol'&&!e.convoy)drawPatrol(c,e,time,'desert',{patrol:DESERT.detectionRadius,chase:DESERT.captureRadius+20});
  else pin(c,e,state.player);
 }
 c.drawImage(fogLayer(state),0,0);
 if(target)disc(c,target.x,target.y,10,'#ffe18d');
 const {x,y}=state.player;disc(c,x,y,21,'#e6cb9a');disc(c,x,y,15,blue);
 sprite(c,5,x-39,y-62,78,78);
 label(c,'我军 '+armySummary(p).deployed,x,y+46,blue);
 return t;
}
