import {drawPatrol} from './map-patrol-art.js';
import {NORTH,connectedOutposts} from './region-north.js';
import {worldTransform} from './expedition-art.js';
import {armySummary,getWorldEntities} from './expedition.js';
import {drawMapLandmark} from './map-landmarks.js';
import {drawArmyBadge,drawArmyRing,drawBuildingFocus,drawBuildingLabel} from './map-building-ui.js';
let ground=null,fog=null,fogKey='';
const ink='#514431',blue='#386884';
function path(c,points,color,width){c.beginPath();points.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.strokeStyle=color;c.lineWidth=width;c.lineJoin='round';c.lineCap='round';c.stroke()}
function disc(c,x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
function flag(c,x,y,color,size=1){c.save();c.translate(x,y);c.scale(size,size);path(c,[{x:0,y:8},{x:0,y:-44}],ink,3);c.beginPath();c.moveTo(2,-44);c.quadraticCurveTo(18,-53,38,-41);c.lineTo(29,-23);c.quadraticCurveTo(17,-33,2,-25);c.closePath();c.fillStyle=color;c.fill();c.strokeStyle='#f7e7bc';c.lineWidth=2;c.stroke();c.restore()}
function makeGround(){if(ground)return ground;ground=document.createElement('canvas');ground.width=NORTH.width;ground.height=NORTH.height;const c=ground.getContext('2d');c.fillStyle='#d8c49b';c.fillRect(0,0,NORTH.width,NORTH.height);let seed=19371;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);for(let i=0;i<8000;i++){c.fillStyle=i%3?'#75674314':'#fff4d528';c.fillRect(random()*NORTH.width,random()*NORTH.height,1+random()*4,1+random()*2)}
 for(const o of NORTH.obstacles){if(o.type==='rect'){c.fillStyle='#74949a';c.fillRect(o.x,o.y,o.width,o.height);path(c,[{x:o.x,y:o.y},{x:o.x,y:o.y+o.height}],'#a7b5a3',7);path(c,[{x:o.x+o.width,y:o.y},{x:o.x+o.width,y:o.y+o.height}],'#a7b5a3',7);for(let y=o.y+15;y<o.y+o.height;y+=25)path(c,[{x:o.x+15,y},{x:o.x+45,y:y-5},{x:o.x+75,y:y+2}],'#e3e3c966',2)}else{disc(c,o.x,o.y,o.r,'#bcae8e');for(let r=o.r;r>12;r-=15){c.beginPath();c.ellipse(o.x,o.y,r,r*.88,.2,0,Math.PI*2);c.strokeStyle='#817354';c.lineWidth=1.8;c.stroke()}}}
 for(const road of NORTH.roads){path(c,road.points,'#9b825655',38);path(c,road.points,'#e9d3a1',31);path(c,road.points,'#b89a6555',1)}
 for(const b of NORTH.bridges){c.fillStyle='#c4aa76';c.fillRect(b.x,b.y+15,b.width,b.height-30);for(let x=b.x+6;x<b.x+b.width;x+=12)path(c,[{x,y:b.y+15},{x,y:b.y+b.height-15}],'#88714c',2);path(c,[{x:b.x,y:b.y+15},{x:b.x+b.width,y:b.y+15}],ink,4);path(c,[{x:b.x,y:b.y+b.height-15},{x:b.x+b.width,y:b.y+b.height-15}],ink,4)}
 // Sparse edge vegetation is decorative; collision remains the exact contour data.
 for(let i=0;i<180;i++){const x=random()*NORTH.width,y=random()*NORTH.height;if(x>100&&x<1700&&y>90&&y<1010)continue;disc(c,x,y,8+random()*8,'#78825850');disc(c,x-3,y-4,7,'#8c94644a')}return ground}
function makeFog(state){const key=state.explored.join(',');if(fog&&key===fogKey)return fog;fogKey=key;fog??=document.createElement('canvas');fog.width=NORTH.width;fog.height=NORTH.height;const c=fog.getContext('2d');c.fillStyle='#dbcfb3';c.fillRect(0,0,fog.width,fog.height);c.globalCompositeOperation='destination-out';for(const cell of state.explored){const x=cell%18*100+50,y=Math.floor(cell/18)*100+50,g=c.createRadialGradient(x,y,55,x,y,96);g.addColorStop(0,'#000');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(x-96,y-96,192,192)}c.globalCompositeOperation='source-over';return fog}
// Match each logical supply link to the same bends the terrain painter uses.
const supplyRoad=NORTH.roads.find(r=>r.id==='north-supply-road').points;
const shortRoad=NORTH.roads.find(r=>r.id==='north-short-road').points;
const supplyRoutes=[
 {from:NORTH.camp,to:NORTH.outposts[0],points:supplyRoad.slice(0,2)},
 {from:NORTH.outposts[0],to:NORTH.outposts[1],points:supplyRoad.slice(1,4)},
 {from:NORTH.camp,to:NORTH.outposts[2],gate:'north-pass',points:shortRoad.slice(0,6)},
 {from:NORTH.outposts[1],to:NORTH.outposts[2],gate:'north-watch',points:supplyRoad.slice(3,6)}
];
function supplyLines(c,n,supply,time){
 c.save();c.setLineDash([8,10]);c.lineDashOffset=-time*12;
 for(const {from,to,gate,points} of supplyRoutes){
  if((from===NORTH.camp||supply.has(from.id))&&supply.has(to.id)&&(!gate||n.forts.includes(gate)))path(c,points,'#46758bbe',4);
 }
 c.restore();
}
export function drawNorth(canvas,p,{time=0,target=null,overview=false,focus=null}={}){const t=worldTransform(canvas,p,{overview}),dpr=Math.min(globalThis.devicePixelRatio||1,2);if(canvas.width!==Math.round(t.w*dpr)||canvas.height!==Math.round(t.h*dpr)){canvas.width=t.w*dpr;canvas.height=t.h*dpr}const c=canvas.getContext('2d'),n=p.expedition.north;c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#b8aa89';c.fillRect(0,0,t.w,t.h);c.scale(t.scale,t.scale);c.translate(-t.x,-t.y);c.drawImage(makeGround(),0,0);const supply=new Set(connectedOutposts(n).map(e=>e.id));
 supplyLines(c,n,supply,time);
 const entities=getWorldEntities(p).filter(e=>e.visible&&(e.kind!=='patrol'||e.alive)).sort((a,b)=>a.y-b.y);
 const labels=[];
 for(const e of entities){
  if(e.kind==='patrol'){drawPatrol(c,e,time,'north',{patrol:NORTH.detectionRadius,chase:NORTH.captureRadius+20});continue}
  drawMapLandmark(c,e,time,'north');
  drawBuildingFocus(c,e,focus);
  const friendly=e.kind==='camp'||e.cleared;
  const faction=friendly?'friendly':['fort','outpost'].includes(e.kind)?'enemy':'neutral';
  let state=e.claimed?'已领取':e.cleared?'已攻克':e.unlocked===false?'未开放':'';
  if(e.kind==='outpost')state=e.connected?'连通':e.occupied?'未连通':'待收复';
  labels.push([e,{faction,state,offset:['exit','event'].includes(e.kind)?23:40}]);
 }
 for(const [e,options] of labels)drawBuildingLabel(c,e,n.player,options);
 c.drawImage(makeFog(n),0,0);if(target){disc(c,target.x,target.y,10,'#f4d584');c.strokeStyle=blue;c.lineWidth=3;c.stroke()}
 const a=n.player;drawArmyRing(c,a);flag(c,a.x,a.y,blue,1);drawArmyBadge(c,a,armySummary(p).deployed);
 return t;
}
