import {fieldGeometry,riverEdge,nearestCrossing} from './field-geometry.js';
import {livingSquads,partitionSquadFigures,squadFigures} from './field-squads.js';

const BLUE={surface:'#1e4757',edge:'#9abece'};
const RED={surface:'#782e27',edge:'#edba83'};
const clamp=(value,min,max)=>Math.max(min,Math.min(value,max));
const project=(point,p)=>({x:p.ox+point.x*p.scaleX,y:p.oy+point.y*p.scaleY});
const markerOffsets=[[0,0],[-38,0],[38,0],[0,-21],[0,21],[-34,-21],[34,-21],[-34,21],[34,21],
 [-65,-3],[65,-3],[-66,23],[66,23],[0,-42],[0,42],[-36,-42],[36,-42],
 [-96,0],[96,0],[-94,22],[94,22],[-46,42],[46,42],[-72,-43],[72,-43],[0,64],
 [-137,0],[137,0],[-105,45],[105,45]];

export function drawTrooper(c,art,x,y,height,flip=false){
 const width=height*art.width/art.height;
 // Use the same light direction for the terrain and the unit contact shadows.
 c.fillStyle='#352a1870';
 c.beginPath();c.ellipse(x-height*.06,y+height*.013,height*.25,height*.1,-.18,0,Math.PI*2);c.fill();
 c.save();c.translate(x,y);if(flip)c.scale(-1,1);
 c.drawImage(art,-width/2,-height,width,height);
 c.restore();
}

function formationFigures(n,center,height,maxWidth,flat=false){
 const columns=Math.min(n,Math.max(2,Math.ceil(Math.sqrt(n*(flat?2.1:1.32)))));
 const rows=Math.ceil(n/columns);
 const dx=Math.min(height*.76,maxWidth/columns),dy=height*(flat?.22:.36);
 return Array.from({length:n},(_,i)=>{
  const row=Math.floor(i/columns),length=Math.min(columns,n-row*columns);
  return {x:center.x+(i%columns-(length-1)/2)*dx,
   y:center.y+(row-(rows-1)/2)*dy};
 });
}

function pennant(c,x,y,side,size){
 const colors=side?RED:BLUE;
 c.strokeStyle='#594426';c.lineWidth=1.2;
 c.beginPath();c.moveTo(x,y+size*.88);c.lineTo(x,y-size*.55);c.stroke();
 const end=x+(side?1:-1)*size*.68;
 c.fillStyle=colors.surface;c.strokeStyle=colors.edge;c.lineWidth=.85;
 c.beginPath();c.moveTo(x,y-size*.52);c.lineTo(end,y-size*.39);
 c.lineTo(end+(side?-1:1)*size*.14,y-size*.08);c.lineTo(x,y-size*.16);
 c.closePath();c.fill();c.stroke();
}

function strength(c,x,y,count,side){
 const colors=side?RED:BLUE,text=count.toLocaleString('zh-CN')+' 人';
 c.font='700 12px system-ui';c.textBaseline='middle';c.textAlign='center';
 const w=c.measureText(text).width+13,h=18,l=x-w/2,r=x+w/2,t=y-h/2,b=y+h/2;
 c.shadowColor='#191b1590';c.shadowOffsetY=2;c.shadowBlur=3;
 c.fillStyle=colors.surface;c.strokeStyle=colors.edge;c.lineWidth=1;
 c.beginPath();c.moveTo(l+4,t);c.lineTo(r-4,t);c.lineTo(r,t+4);
 c.lineTo(r,b-4);c.lineTo(r-4,b);c.lineTo(l+4,b);c.lineTo(l,b-4);c.lineTo(l,t+4);
 c.closePath();c.fill();c.shadowBlur=0;c.shadowOffsetY=0;c.stroke();
 c.fillStyle='#fff3d6';c.fillText(text,x,y+.5);
}

export function drawPreviewSquad(c,group,cell,p,getArt,side){
 const width=cell.width*p.scaleX,vertical=cell.height*p.scaleY;
 const height=Math.min(49,width*.315,vertical*.71);
 const center=project({x:cell.x+cell.width/2,y:cell.y+cell.height*.79},p);
 const art=getArt(side,group.kind,0,group.type);
 const points=formationFigures(squadFigures(group.count),center,height,width*.94);
 for(const point of points)drawTrooper(c,art,point.x,point.y,height);
 if(side&&group.count>=7)pennant(c,center.x+width*.44,center.y-height*.7,side,height*.75);
 if(side)strength(c,center.x,center.y-height-points.length*.43-9,group.count,side);
}

function bridgePosition(point,part,p,bridge){
 if(!bridge)return point;
 const worldY=(point.y-p.oy)/p.scaleY;
 if(part.region<0){
  point.x=Math.min(point.x,p.ox+(riverEdge(bridge,-1,worldY)-14)*p.scaleX);
 }else if(part.region>0){
  point.x=Math.max(point.x,p.ox+(riverEdge(bridge,1,worldY)+14)*p.scaleX);
 }else{
  const {top,bottom}=part.crossing??nearestCrossing(bridge,part.y);
  point.y=clamp(point.y,p.oy+(top+12)*p.scaleY,p.oy+(bottom-10)*p.scaleY);
 }
 return point;
}

const tactics={form:'结阵',charge:'冲锋',rescue:'援护',ambush:'掩护',kite:'拉开',retreat:'后撤'};
function squadTactic(members){
 const counts={};
 for(const unit of members)if(tactics[unit.tactic])counts[unit.tactic]=(counts[unit.tactic]||0)+1;
 const top=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
 return top&&top[1]>=Math.max(1,members.length*.4)?tactics[top[0]]:'';
}

export function drawCombatSquads(c,battle,p,base,zoom,getArt){
 const squads=livingSquads(battle,{separateBanks:true});
 const bridge=battle.terrain==='bridge'?fieldGeometry(battle).bridge:null;
 const figures=[],markers=[];
 const baseHeight=clamp(base.fieldWidth*base.scaleX*.034,19,37);
 const scale=Math.min(1.85,Math.sqrt(battle.wideField?zoom/1.45:zoom));
 const drawnHeight=baseHeight*scale;
 const anchors=[];
 for(const group of squads){
  let marker=null;
  for(const part of partitionSquadFigures(group)){
   if(!part.figureCount)continue;
   const center=project(part,p);
   if(center.x<base.ox-100||center.x>base.ox+base.fieldWidth*base.scaleX+100||
      center.y<base.oy-100||center.y>base.oy+base.fieldHeight*base.scaleY+100)continue;
   const onBridge=bridge&&part.region===0;
   const height=drawnHeight*(onBridge?.87:1);
   if(group.count>6&&!onBridge){
    const y=clamp(center.y,height+52,base.fieldHeight*base.scaleY-61);
    const fits=dy=>!anchors.some(a=>Math.abs(a.x-center.x)<height*2.25&&Math.abs(a.y-y-dy)<height*1.35);
    const shift=[0,-height*.9,height*.9,-height*1.65,height*1.65].find(dy=>
     y+dy>height+49&&y+dy<base.fieldHeight*base.scaleY-57&&fits(dy));
    center.y=y+(shift??0);
    anchors.push(center);
   }
   const positions=group.count<=6?part.members.map(unit=>project(unit,p)):
    formationFigures(part.figureCount,center,height,height*(onBridge?2.8:3.5),onBridge);
   let highest=Infinity;
   for(const [i,position] of positions.entries()){
    const unit=part.members[Math.floor(i*part.members.length/positions.length)];
    const {x,y}=bridgePosition(position,part,p,bridge);
    const pose=unit.walking?Math.floor(battle.time*7+i)%2:0;
    const age=battle.time-(unit.lastAttack??-2);
    const direction=unit.attackTarget?Math.sign(unit.attackTarget.x-unit.x):unit.side?-1:1;
    const recoil=age>=0&&age<.16?Math.sin(age/.16*Math.PI)*direction*2:0;
    highest=Math.min(highest,y-height);
    figures.push({unit,x:x+recoil,y:y-pose*scale,pose,height,flip:unit.side?direction>0:direction<0});
   }
   if(!marker)marker={x:center.x,y:highest-9,count:group.count,side:group.side,pennant:group.count>=7,
    tactic:squadTactic(part.members),
    bannerY:center.y-height*.45,bannerX:center.x+(group.side?1:-1)*height*1.18,height};
  }
  if(marker)markers.push(marker);
 }
 for(const marker of markers)if(marker.pennant)pennant(c,marker.bannerX,marker.bannerY,marker.side,marker.height*.66);
 figures.sort((a,b)=>a.y-b.y);
 for(const {unit,x,y,pose,height,flip} of figures){
  drawTrooper(c,getArt(unit.side,unit.kind,pose,unit.type),x,y,height,flip);
  if(unit.boost>0||unit.flash>0){
   c.strokeStyle=unit.flash>0?'#ffe4a3aa':'#f5c255bb';c.lineWidth=1;
   c.beginPath();c.ellipse(x,y,height*.32,height*.10,0,0,Math.PI*2);c.stroke();
  }
 }
 return markers;
}

export function drawSquadStrength(c,markers,p){
 const {ox,oy,fieldWidth,fieldHeight,scaleX,scaleY}=p;
 const right=ox+fieldWidth*scaleX,bottom=oy+fieldHeight*scaleY;
 const labels=[];
 for(const marker of markers.sort((a,b)=>b.count-a.count)){
  if(marker.x<ox+20||marker.x>right-20||marker.y>bottom||marker.y<oy-55)continue;
  const mirror=marker.side?1:-1,startY=Math.max(marker.y,oy+10);
  const offset=markerOffsets.find(([dx,dy])=>{
   const x=marker.x+dx*mirror,y=startY+dy;
   return x>ox+26&&x<right-26&&y>=oy+9&&y<bottom-9&&
    !labels.some(label=>Math.abs(label.x-x)<51&&Math.abs(label.y-y)<19);
  });
  if(!offset)continue;
  const x=marker.x+offset[0]*mirror,y=startY+offset[1];
  if(Math.abs(x-marker.x)+Math.abs(y-marker.y)>5){
   c.strokeStyle=(marker.side?RED:BLUE).edge;c.lineWidth=.85;c.beginPath();
   c.moveTo(x,y+9);c.lineTo(marker.x,marker.y+10);c.stroke();
  }
  strength(c,x,y,marker.count,marker.side);
  labels.push({x,y});
 }
 let shown=0;
 for(const marker of markers){
  if(!marker.tactic||shown>=3)continue;
  const x=marker.x,y=marker.bannerY+marker.height*.93;
  if(x<ox+16||x>right-16||y<oy||y>bottom-7||
     labels.some(label=>Math.abs(label.x-x)<38&&Math.abs(label.y-y)<16))continue;
  c.font='700 10px system-ui';c.textAlign='center';c.textBaseline='middle';
  c.lineWidth=2.8;c.strokeStyle='#272d25';c.fillStyle='#fff0bd';
  c.strokeText(marker.tactic,x,y);c.fillText(marker.tactic,x,y);
  labels.push({x,y});
  shown++;
 }
}
