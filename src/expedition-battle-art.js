import {BANNER_RADIUS} from './chapter6-battle.js';
import {drawFieldObjectives} from './field-objective-art.js';
import {formationCells} from './field-formation.js';
import {livingSquads} from './field-squads.js';
import {drawPreviewSquad,drawCombatSquads,drawSquadStrength} from './expedition-squad-art.js';
import {UNITS} from './game.js';
import {TERRAIN_FRAMES} from './field-terrain-frames.js';
import {battlefieldSiteLayout,coverDeploymentArea,fieldGeometry,reinforcementArea,riverEdge,isDesertField,FIELD_SAND_ZONES,WIDE_FIELD_ZOOM} from './field-geometry.js';
import {enemyLaneIntel} from './field-power.js';
import {cameraProjection,createFieldCamera} from './field-camera.js';
import {drawDamageNumbers} from './field-damage.js';
import {drawTacticalCues,drawTacticalHud} from './field-tactics-art.js';
import {drawAttack} from './field-attack-visuals.js';
import {treeHas} from './tree-progression.js';
import {treeUnitArt} from './tree-art-frames.js';
import {asset,battlefieldLandscape,SQUAD_ATLAS,SQUAD_FRAMES} from './expedition-assets.js';
const INK='#493a29',BLUE='#365f7b',RED='#993f2d';
const backgrounds=new WeakMap(),sprites=new Map();
const hudLayouts=new WeakMap();
function scenicTacticsOrigin(canvas,width,height){
 const cached=hudLayouts.get(canvas);
 if(cached?.width===width&&cached.height===height)return cached.origin;
 const scene=canvas.parentElement;
 const header=scene?.querySelector('.exp-war-title');
 const rows=scene?.querySelectorAll('.exp-war-title,.exp-war-score,.exp-war-power')??[];
 let bottom=0;
 for(const row of rows)bottom=Math.max(bottom,row.offsetTop+row.offsetHeight);
 const origin={ox:header?.offsetLeft??16,oy:bottom||58};
 hudLayouts.set(canvas,{width,height,origin});
 return origin;
}
function line(c,pts,color=INK,width=2){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()}
function ellipse(c,x,y,rx,ry,color,stroke){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.4;c.stroke()}}
function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function tree(c,x,y,r,rand){ellipse(c,x+5,y+8,r,r*.7,'#4b472632');for(let i=0;i<9;i++){const a=i*2.4,rr=r*(.26+rand()*.22);ellipse(c,x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.45,rr,rr*.9,i%3===0?'#a6a270':i%3===1?'#7c8450':'#93935c',INK)}line(c,[[x-4,y+12],[x+4,y-5]],'#646345',2)}
function background(battle,ground){const {width:W,height:H,cx,cy,forestY}=fieldGeometry(battle),terrain=battle.terrain,atlas=asset('expedition/terrain-atlas.webp');const key=(atlas?'atlas':'fallback')+(ground?'art':'fallback');const cached=backgrounds.get(battle);if(cached?.key===key)return cached.canvas;const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const c=canvas.getContext('2d'),rand=seeded(83);c.fillStyle='#dec394';c.fillRect(0,0,W,H);if(ground){c.globalAlpha=.7;c.drawImage(ground,0,0,W,H);c.globalAlpha=1}
 if(terrain==='forest'){c.fillStyle='#667d4630';c.fillRect(0,0,W,forestY);for(let i=0;i<72;i++)tree(c,rand()*W,40+rand()*(forestY-90),18+rand()*12,rand);c.font='20px serif';c.fillStyle='#3f5737';c.fillText('林地 · 移速降低 / 远程掩护',cx-185,forestY-20)}
 if(terrain==='bridge'){c.save();c.translate(cx-800,cy-450);c.fillStyle='#526f6b';c.fillRect(761,450-cy,78,H);c.fillStyle='#8fa5a0';c.fillRect(770,450-cy,60,H);for(let y=450-cy;y<H+450-cy;y+=33){line(c,[[781,y],[786,y+12],[780,y+24]],'#d6dfc17a',2);line(c,[[812,y+10],[818,y+22]],'#d6dfc17a',2)}c.fillStyle='#bdab81';c.strokeStyle=INK;c.lineWidth=3;c.fillRect(746,350,108,200);c.strokeRect(746,350,108,200);for(let y=355;y<550;y+=20){line(c,[[750,y],[850,y]],'#6e6049',2);line(c,[[y%40?782:815,y],[y%40?782:815,y+20]],'#8e7b56',1)}for(const y of[350,543]){c.fillStyle='#e3d0a2';c.fillRect(740,y,120,7);c.strokeRect(740,y,120,7)}c.restore()}
 // Low contrast border planting preserves the center and does not create obstacles.
 if(atlas){const stamp=(name,x,y,width)=>{const f=TERRAIN_FRAMES[name],height=width*f.h/f.w;c.drawImage(atlas,f.x,f.y,f.w,f.h,x-width/2,y-height*.8,width,height)};c.globalAlpha=.55;for(let i=0;i<85;i++){const x=40+rand()*(W-80),y=i%2?35+rand()*75:H-25-rand()*65;stamp(i%7===0?'boulder':i%3===0?'bush':'grass',x,y,35+rand()*38)}for(let i=0;i<18;i++){const x=50+rand()*(W-100);if(terrain==='bridge'&&Math.abs(x-cx)<75)continue;stamp(i%2?'broadTree':'pineCluster',x,50+rand()*80,80+rand()*35)}c.globalAlpha=1}
 backgrounds.set(battle,{key,canvas});return canvas}
/** Cached tiny ink sprites: two teams × three roles × two animation poses. */
function troop(side,kind,pose,type){const sheet=type<3&&asset(SQUAD_ATLAS);
 if(sheet){
  const index=side*3+type,key='squad-'+index;
  if(!sprites.has(key)){
   const [x,y,w,h]=SQUAD_FRAMES[index],tile=document.createElement('canvas');
   tile.width=w;tile.height=h;tile.getContext('2d').drawImage(sheet,x,y,w,h,0,0,w,h);
   sprites.set(key,tile);
  }
  return sprites.get(key);
 }
 const info=treeUnitArt(type),art=type<3?asset('expedition/atlas.webp'):info?asset('tree/'+info.file+'.webp'):null;
 const key=`${side}-${kind}-${pose}-${type}-${art?'art':'ink'}`;if(sprites.has(key))return sprites.get(key);const a=document.createElement('canvas');a.width=40;a.height=48;const c=a.getContext('2d'),color=side?RED:BLUE;if(art){const f=type<3?{x:type*art.naturalWidth/3,y:0,w:art.naturalWidth/3,h:art.naturalHeight/2}:info.frame,scale=Math.min(39/f.w,44/f.h);c.drawImage(art,f.x,f.y,f.w,f.h,(40-f.w*scale)/2,(46-f.h*scale)/2+pose,f.w*scale,f.h*scale);if(side){c.globalCompositeOperation='source-atop';c.fillStyle='#b6432850';c.fillRect(0,0,40,48);c.globalCompositeOperation='source-over'}c.fillStyle=color;c.fillRect(16,44,8,2);sprites.set(key,a);return a}c.translate(20,24);ellipse(c,1,10,10,4,'#59442e35');line(c,[[-3,3],[-4-pose,11]],'#3c342c',3);line(c,[[3,3],[5+pose,10]],'#3c342c',3);ellipse(c,0,0,7,9,color,INK);ellipse(c,-1,-6,5,5,'#d9bd8a',INK);ellipse(c,0,-9,6,3,side?'#913e2e':'#456980',INK);line(c,[[-4,-9],[4,-9]],'#d1c190',1);line(c,[[-5,0],[6,0]],'#cbb885',1.4);if(kind==='shield'){ellipse(c,5,3,6,8,color,INK);line(c,[[5,-3],[5,9]],'#d6bc80',1.5);ellipse(c,5,3,1.4,1.4,'#ead9aa');line(c,[[-8,-17],[-8,10]],INK,2);line(c,[[-11,-12],[-8,-19],[-5,-12]],'#d2d3bb',2)}else if(kind==='ranged'){c.strokeStyle='#5e432c';c.lineWidth=2;c.beginPath();c.arc(4,0,11,-1.1,1.1);c.stroke();line(c,[[9,-10],[9,10]],'#dfca95',1);line(c,[[1,0],[13,0]],'#433521',1.5)}else{line(c,[[8,-17],[8,10]],'#5d4932',2);line(c,[[5,-14],[8,-20],[11,-14]],'#d5d1ad',2);line(c,[[2,-2],[8,2]],color,3)}sprites.set(key,a);return a}
function cover(c,cv){c.save();c.translate(cv.x,cv.y);
 if(cv.preset&&cv.hp>0){
  ellipse(c,0,0,28,53,cv.owner===1?'#a4422945':'#f8e5a84f',cv.owner===1?'#a54e32':'#fff0bb');
  line(c,[[0,-38],[0,-76]],'#4f4030',4);
  c.fillStyle=cv.owner===1?'#9d402c':'#ead49e';c.fillRect(1,-76,28,17);
 }c.globalAlpha=cv.hp>0?1:.3;if(cv.material==='stone'){for(let y=-40;y<=40;y+=16){c.fillStyle='#77766a';c.fillRect(-15,y,30,13);c.strokeStyle='#49493f';c.lineWidth=2;c.strokeRect(-15,y,30,13);c.fillStyle='#a5a18b';c.fillRect(-12,y+2,24,3)}}else{line(c,[[-6,-45],[-6,45]],'#8f653c',12);line(c,[[5,-45],[5,45]],'#cfaa65',6);for(let y=-40;y<=40;y+=16){line(c,[[-14,y+7],[13,y-7]],INK,5);line(c,[[-14,y+6],[13,y-8]],'#c6a269',3)}}if(cv.hp<cv.maxHp&&cv.hp>0){c.fillStyle='#6b5036';c.fillRect(-17,54,34,4);c.fillStyle='#b4ac62';c.fillRect(-17,54,34*cv.hp/cv.maxHp,4)}c.restore()}
export function fieldProjection(w,h,field={},deploy=false){
 const {width:W,height:H}=fieldGeometry(field);
 if(field.scenicField)return {fieldWidth:W,fieldHeight:H,scale:w/W,scaleX:w/W,scaleY:h/H,ox:0,oy:0};
 const compact=h<=499;
 const top=deploy?(compact?67:96):(compact?92:116);
 const bottom=deploy?(compact?71:122):(compact?100:112);
 const ox=deploy?0:w<740?46:54;
 return {fieldWidth:W,fieldHeight:H,scale:(w-ox*2)/W,scaleX:(w-ox*2)/W,scaleY:Math.max(100,h-top-bottom)/H,ox,oy:top};
}
const unitKind=type=>/防御|护阵/.test(UNITS[type].role)?'shield':UNITS[type].range>=150?'ranged':'melee';
function drawOrderPreview(c,battle,state,cells,p){
 const layout=battlefieldSiteLayout(battle);
 const proj=pt=>({x:p.ox+pt.x*p.scaleX,y:p.oy+pt.y*p.scaleY});
 // Draw enemy lane intel tags using the real deployed lane assignment.
 const intel=enemyLaneIntel(battle);
 c.save();
 c.font='700 12px system-ui';c.textAlign='center';c.textBaseline='middle';
 for(const lane of intel.lanes){
  if(!lane.count)continue;
  const pt=proj({x:lane.labelX,y:lane.labelY});
  const text=`${lane.name} · ${lane.count.toLocaleString('zh-CN')} 人`;
  const w=c.measureText(text).width+18,h=22,l=pt.x-w/2,t=pt.y-h/2;
  c.fillStyle='#722b23f0';c.strokeStyle='#edc283';c.lineWidth=1.2;
  c.beginPath();if(c.roundRect)c.roundRect(l,t,w,h,4);else c.rect(l,t,w,h);c.fill();c.stroke();
  c.fillStyle='#fff3d4';c.fillText(text,pt.x,pt.y+.5);
 }
 if(intel.unknownCount>0){
  const pt=proj({x:battle.width*.72,y:battle.height*.5});
  const text=`路线未明 · ${intel.unknownCount} 人`;
  const w=c.measureText(text).width+18,h=22,l=pt.x-w/2,t=pt.y-h/2;
  c.fillStyle='#593c28e8';c.strokeStyle='#d6ba78';c.lineWidth=1.1;
  c.beginPath();if(c.roundRect)c.roundRect(l,t,w,h,4);else c.rect(l,t,w,h);c.fill();c.stroke();
  c.fillStyle='#fff3d4';c.fillText(text,pt.x,pt.y+.5);
 }
 // Draw clickable hold/lane anchors while editing a hold/intercept squad.
 const editGroup=state.edit!=null?state.slots[state.edit]:null;
 if(!state.cover&&editGroup?.order&&['hold','intercept'].includes(editGroup.order.kind)){
  const anchors=editGroup.order.kind==='hold'?layout.holdPoints:layout.lanes.map(l=>({name:l.name,x:l.intercept.x,y:l.intercept.y}));
  for(const a of anchors){
   const pt=proj(a);
   c.strokeStyle='#ffe28a';c.fillStyle='#1b3a38c8';c.lineWidth=1.5;c.setLineDash([4,3]);
   c.beginPath();c.arc(pt.x,pt.y,16,0,Math.PI*2);c.fill();c.stroke();c.setLineDash([]);
  }
 }
 // Draw assigned squad order curves & target badges.
 state.slots.forEach((group,i)=>{
  if(!group?.order||group.order.kind==='free')return;
  const active=i===state.edit;
  const fromCell=cells[i];
  const from=proj({x:fromCell.x+fromCell.width,y:fromCell.y+fromCell.height*.5});
  let to=null;
  if(group.order.kind==='escort'){
   const targetCell=cells[group.order.targetSlot];
   if(!targetCell)return;
   to=proj({x:targetCell.x+targetCell.width*.5,y:targetCell.y+targetCell.height*.5});
  }else to=proj(group.order);
  const mx=(from.x+to.x)/2,my=(from.y+to.y)/2+(group.order.kind==='intercept'?26:12);
  c.strokeStyle=group.order.kind==='escort'?'#75e5d8':'#fff0c2';
  c.globalAlpha=active?.95:.58;
  c.lineWidth=active?2.4:1.6;
  c.setLineDash([6,4]);
  c.beginPath();c.moveTo(from.x,from.y);c.quadraticCurveTo(mx,my,to.x,to.y);c.stroke();
  c.setLineDash([]);
  c.fillStyle=group.order.kind==='escort'?'#1a4648':'#7e531d';
  c.strokeStyle=group.order.kind==='escort'?'#8cf0e4':'#ffe394';
  c.lineWidth=1.6;
  c.beginPath();c.arc(to.x,to.y,13,0,Math.PI*2);c.fill();c.stroke();
  c.fillStyle='#fff6d9';c.font='800 10px system-ui';
  c.fillText(group.order.kind==='hold'?'守':group.order.kind==='intercept'?'拦':'护',to.x,to.y+.5);
 });
 c.restore();
}
function drawFormationPreview(c,battle,state,p){
 const cells=formationCells(battle.width,battle.height,battle.wideField,battle.site);
 if(!state.cover)state.slots.forEach((group,i)=>{
  if(group)drawPreviewSquad(c,{...group,kind:unitKind(group.type)},cells[i],p,troop,0);
 });
 for(const group of livingSquads(battle).filter(g=>g.side===1)){
  const slot=cells[group.slot];
  if(!slot)continue;
  // Mirror the starting cells rather than previewing reserve troops on the field.
  const cell={...slot,x:battle.width-slot.x-slot.width};
  drawPreviewSquad(c,{...group,kind:group.parts[0].members[0].kind},cell,p,troop,1);
 }
 drawOrderPreview(c,battle,state,cells,p);
}
function deploymentZone(c,battle){
 const {left,right,top,bottom}=coverDeploymentArea(battle);
 c.fillStyle='#447b9f38';c.fillRect(left,top,right-left,bottom-top);
 c.strokeStyle='#e3f7ff';c.lineWidth=3;c.setLineDash([12,9]);
 c.strokeRect(left,top,right-left,bottom-top);c.setLineDash([]);
}
function drawFallbackWideField(c,battle,ground){
 const {width,height,forestY,bridge}=fieldGeometry(battle);
 if(ground)c.drawImage(ground,0,0,width,height);
 else{c.fillStyle='#c8ad76';c.fillRect(0,0,width,height)}
 if(battle.terrain==='forest'){
  c.fillStyle='#547d4e66';c.fillRect(0,0,width,forestY);
 }
 if(battle.terrain==='bridge'){
  c.fillStyle='#346d74';c.beginPath();
  c.moveTo(riverEdge(bridge,-1,0),0);
  c.lineTo(riverEdge(bridge,1,0),0);
  c.lineTo(riverEdge(bridge,1,height),height);
  c.lineTo(riverEdge(bridge,-1,height),height);
  c.closePath();c.fill();
  for(const {top,bottom} of bridge.crossings){
   c.fillStyle='#a98d61';c.fillRect(riverEdge(bridge,-1,bottom)-18,top,bridge.right-bridge.left+36,bottom-top);
  }
 }
}
function drawSoftSand(c,battle,width,height){
 if(!isDesertField(battle))return;
 c.save();
 c.lineWidth=3;
 c.setLineDash([11,9]);
 for(const zone of FIELD_SAND_ZONES){
  const x=zone.x*width,y=zone.y*height,rx=zone.rx*width,ry=zone.ry*height;
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  c.fillStyle='#a94c2f2e';c.fill();
  c.strokeStyle='#fbdfa78a';c.stroke();
  c.font='bold 26px serif';c.textAlign='center';c.textBaseline='middle';
  c.fillStyle='#533321';c.fillText('流沙',x,y);
 }
 c.restore();
}
function drawBannerAuras(c,battle){
 if(!battle.chapter6BannerGrid||battle.phase!=='battle')return;
 const shown=[];
 c.save();
 c.setLineDash([10,8]);
 c.lineWidth=3;
 for(const flag of battle.units){
  if(shown.length===6)break;
  if(flag.type!==37||flag.hp<=0||shown.some(other=>other.side===flag.side&&
    (other.x-flag.x)**2+(other.y-flag.y)**2<BANNER_RADIUS**2))continue;
  shown.push(flag);
  c.strokeStyle=flag.side?'#dc9368a6':'#a9dfd1a6';
  c.beginPath();c.arc(flag.x,flag.y,BANNER_RADIUS,0,Math.PI*2);c.stroke();
 }
 c.restore();
}
function drawTacticalTrails(c,battle,p){
 let shown=0;
 c.save();
 c.strokeStyle='#f3cb63';c.fillStyle='#f3cb63';c.lineWidth=2;c.setLineDash([5,4]);
 for(const u of battle.units){
  if(u.hp<=0||shown>=6)continue;
  if(!['retreat','wounded','rescue'].includes(u.tactic)||!u.tacticalGoal)continue;
  const sx=p.ox+u.x*p.scaleX,sy=p.oy+u.y*p.scaleY;
  const tx=p.ox+u.tacticalGoal.x*p.scaleX,ty=p.oy+u.tacticalGoal.y*p.scaleY;
  if(Math.hypot(tx-sx,ty-sy)<12)continue;
  c.globalAlpha=.85;
  c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo((sx+tx)/2,(sy+ty)/2+10,tx,ty);c.stroke();
  const a=Math.atan2(ty-sy,tx-sx);
  c.setLineDash([]);
  c.beginPath();c.moveTo(tx,ty);c.lineTo(tx-Math.cos(a-.5)*6,ty-Math.sin(a-.5)*6);c.lineTo(tx-Math.cos(a+.5)*6,ty-Math.sin(a+.5)*6);c.closePath();c.fill();
  c.setLineDash([5,4]);
  shown++;
 }
 c.restore();
}
function drawHighlights(c,battle,p,base,zoom){
 const list=battle.highlights;
 if(!list?.length)return;
 const vs=Math.min(1.8,Math.sqrt(zoom||1));
 c.save();
 for(const h of list){
  const progress=Math.min(1,Math.max(0,1-h.life/(h.duration||.4)));
  const fade=1-progress;
  const x=p.ox+h.x*p.scaleX,y=p.oy+h.y*p.scaleY;
  if(x<base.ox-90||x>base.ox+base.fieldWidth*base.scaleX+90||y<base.oy-90||y>base.oy+base.fieldHeight*base.scaleY+90)continue;
  if(h.kind==='death'){
   c.globalAlpha=fade*.58;
   const r=(5+progress*12)*vs;
   c.fillStyle=h.side?'#b58f74':'#8ea1a8';
   c.beginPath();c.ellipse(x,y+2*vs,r,r*.48,0,0,Math.PI*2);c.fill();
   c.strokeStyle='#efe0c0';c.lineWidth=1.1;
   c.beginPath();c.ellipse(x,y-progress*6*vs,r*.65,r*.3,0,0,Math.PI*2);c.stroke();
  }else if(h.kind==='charge'){
   const r=(14+progress*42)*vs;
   c.globalAlpha=fade*.82;
   c.strokeStyle=h.side?'#f29b63':'#f7d06b';c.lineWidth=2.6;
   c.beginPath();c.ellipse(x,y,r,r*.45,0,0,Math.PI*2);c.stroke();
   c.globalAlpha=fade*.24;c.fillStyle='#ffe48f';c.fill();
  }else if(h.kind==='chargeStrike'){
   const r=(10+progress*26)*vs;
   c.globalAlpha=fade*.92;
   c.strokeStyle='#ffe48a';c.lineWidth=2.4;
   c.beginPath();c.arc(x,y,r*.7,0,Math.PI*2);c.stroke();
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3+(h.seq%3)*.25;
    c.beginPath();c.moveTo(x+Math.cos(a)*r*.35,y+Math.sin(a)*r*.35);c.lineTo(x+Math.cos(a)*r*1.15,y+Math.sin(a)*r*1.15);c.stroke();
   }
  }else if(h.kind==='lightning'){
   const sx=p.ox+h.fromX*p.scaleX,sy=p.oy+h.fromY*p.scaleY;
   const dx=x-sx,dy=y-sy,length=Math.max(1,Math.hypot(dx,dy));
   const bend=Math.min(6*vs,length*.15),nx=-dy/length*bend,ny=dx/length*bend;
   c.globalAlpha=fade;
   line(c,[[sx,sy],[sx+dx*.31+nx,sy+dy*.31+ny],[sx+dx*.64-nx,sy+dy*.64-ny],[x,y]],'#b1a4fa',4);
   line(c,[[sx,sy],[sx+dx*.31+nx,sy+dy*.31+ny],[sx+dx*.64-nx,sy+dy*.64-ny],[x,y]],'#fff1ce',1.4);
  }else if(h.kind==='blast'){
   const rx=(h.radius||45)*p.scaleX*(.4+.75*progress),ry=(h.radius||45)*p.scaleY*(.4+.75*progress);
   c.globalAlpha=fade*.38;c.fillStyle=h.flame?'#f5933b':'#f2c56b';
   c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();
   c.globalAlpha=fade*.92;c.strokeStyle=h.flame?'#ffe294':'#fff3c7';c.lineWidth=2.6;
   c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.stroke();
  }else if(h.kind==='coverHit'){
   const hy=p.oy+(h.hitY??h.y)*p.scaleY,dir=h.fromSide?1:-1;
   c.globalAlpha=Math.min(1,h.life/.3);
   // Embedded arrow & wood/stone impact spark on cover face.
   c.strokeStyle='#6d4d2c';c.lineWidth=1.8;
   c.beginPath();c.moveTo(x+dir*5*vs,hy);c.lineTo(x+dir*18*vs,hy-4*vs);c.stroke();
   c.strokeStyle='#ffe9a8';c.lineWidth=1.6;
   for(let i=0;i<3;i++){const a=(i-1)*.7+(dir>0?0:Math.PI);c.beginPath();c.moveTo(x+dir*5*vs,hy);c.lineTo(x+dir*5*vs+Math.cos(a)*9*vs,hy+Math.sin(a)*9*vs);c.stroke()}
   // Consolidated shield/cover absorb badge matching v0.2 design.
   const label=`${h.demolition?'工事受损':'掩体吸收'} ${Math.max(0,Math.ceil(h.hp))}/${h.maxHp}`;
   c.font='700 11px system-ui';c.textAlign='center';c.textBaseline='middle';
   const bw=c.measureText(label).width+16,bh=24,bx=x-bw/2,by=y-54*vs-bh;
   c.fillStyle='#1f2c2de8';c.strokeStyle='#d6ba78';c.lineWidth=1.1;
   c.beginPath();if(c.roundRect)c.roundRect(bx,by,bw,bh,5);else c.rect(bx,by,bw,bh);c.fill();c.stroke();
   c.fillStyle='#fff4d6';c.fillText(label,x,by+9);
   const ratio=Math.max(0,Math.min(1,h.hp/Math.max(1,h.maxHp)));
   c.fillStyle='#4a3c2a';c.fillRect(bx+8,by+17,bw-16,3.5);
   c.fillStyle='#e5be5f';c.fillRect(bx+8,by+17,(bw-16)*ratio,3.5);
  }else if(h.kind==='coverBreak'){
   c.globalAlpha=fade*.95;
   c.fillStyle=h.material==='stone'?'#8a8778':'#b08248';c.strokeStyle='#3c2f22';c.lineWidth=1;
   for(let i=0;i<6;i++){
    const a=i*Math.PI/3+.3,dist=(10+progress*36)*vs;
    const px=x+Math.cos(a)*dist,py=y+Math.sin(a)*dist*.65-Math.sin(progress*Math.PI)*12*vs;
    c.fillRect(px-3*vs,py-2*vs,6*vs,4*vs);c.strokeRect(px-3*vs,py-2*vs,6*vs,4*vs);
   }
   c.font='800 12px system-ui';c.textAlign='center';c.textBaseline='middle';
   c.lineWidth=3;c.strokeStyle='#2a1d14';c.fillStyle='#ffd078';
   c.strokeText('掩体崩毁',x,y-22*vs-progress*18);c.fillText('掩体崩毁',x,y-22*vs-progress*18);
  }else if(h.kind==='squadWipe'||h.kind==='morale'){
   const lift=progress*22,pop=progress<.16?1+Math.sin(progress/.16*Math.PI)*.25:1;
   const text=h.kind==='morale'?'阵线动摇':h.side?'破阵！':'小队覆没';
   c.globalAlpha=Math.min(1,h.life/.32);
   c.font=`900 ${Math.round(14*pop)}px system-ui`;c.textAlign='center';c.textBaseline='middle';
   const bw=c.measureText(text).width+20,bh=24,bx=x-bw/2,by=y-28*vs-lift-bh/2;
   c.fillStyle=h.side?'#233c39f0':'#59251ff0';
   c.strokeStyle=h.side?'#f3cc6c':'#f29b7c';c.lineWidth=1.5;
   c.beginPath();if(c.roundRect)c.roundRect(bx,by,bw,bh,5);else c.rect(bx,by,bw,bh);c.fill();c.stroke();
   c.fillStyle=h.side?'#ffefb8':'#ffd8c8';
   c.fillText(text,x,by+bh/2+.5);
  }
 }
 c.restore();
}
export function drawField(canvas,battle,camera=createFieldCamera(battle,battle.wideField?WIDE_FIELD_ZOOM:1),formation=null,selectedSquad=null){
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(globalThis.devicePixelRatio||1,2);if(!w||!h)return{scale:1,ox:0,oy:0};if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 const c=canvas.getContext('2d');
 const landscape=battlefieldLandscape(battle);
 const ground=landscape||battle.wideField?null:asset('expedition/battle-ground.webp');
 c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#dec394';c.fillRect(0,0,w,h);
 const {width:W,height:H}=fieldGeometry(battle);
 const base=fieldProjection(w,h,battle,Boolean(formation)),rawP=cameraProjection(base,camera);
 let shakeX=0,shakeY=0;
 if(!formation&&battle.shake?.time>0&&battle.shake.duration>0){
  const damp=battle.shake.time/battle.shake.duration,amp=battle.shake.power*damp;
  shakeX=Math.sin(battle.time*85)*amp;
  shakeY=Math.cos(battle.time*68)*amp*.65;
 }
 const p={...rawP,ox:rawP.ox+shakeX,oy:rawP.oy+shakeY};
 const {scale,scaleX,scaleY,ox,oy}=p;
 if(!battle.scenicField&&ground)c.drawImage(ground,0,0,w,h);
 c.save();c.beginPath();c.rect(base.ox,base.oy,W*base.scaleX,H*base.scaleY);c.clip();
 c.translate(ox,oy);c.scale(scaleX,scaleY);
 if(battle.wideField&&!landscape)drawFallbackWideField(c,battle,ground);
 else c.drawImage(landscape||background(battle,ground),0,0,W,H);
 if(!landscape&&battle.site==='north-citadel'){
  const {bridge}=fieldGeometry(battle);
  let top=0;c.fillStyle='#7e7363';
  for(const gate of bridge.crossings){c.fillRect(bridge.left,top,bridge.right-bridge.left,gate.top-top);top=gate.bottom}
  c.fillRect(bridge.left,top,bridge.right-bridge.left,H-top);
 }
 drawSoftSand(c,battle,W,H);
 if(battle.phase==='deploy'&&(!formation||formation.cover))deploymentZone(c,battle);
 const reveal=treeHas(battle.profile,'B02');
 if(reveal){
  const {left,top,right,bottom}=reinforcementArea(battle,1)??{left:W-500,right:W-100,top:60,bottom:H-60};
  c.strokeStyle='#a24536';c.lineWidth=4;c.setLineDash([12,9]);
  c.strokeRect(left-25,top-25,right-left+50,bottom-top+50);c.setLineDash([]);
  c.font='bold 30px serif';c.fillStyle='#743b30';
  c.fillText('敌方增援入口',left-30,top-40);
 }
 c.save();c.setTransform(dpr,0,0,dpr,0,0);
 drawFieldObjectives(c,battle.objectives,p,battle);
 c.restore();
 drawBannerAuras(c,battle);
 for(const cv of battle.covers)cover(c,cv);
 if(formation){
  c.setTransform(dpr,0,0,dpr,0,0);
  drawFormationPreview(c,battle,formation,{scaleX,scaleY,ox,oy});
  if(reveal&&battle.wideField){
   const markerY=h*(isDesertField(battle)?.75:.20);
   c.font='700 11px system-ui';c.fillStyle='#642f26e8';c.fillRect(w-114,markerY,102,20);
   c.fillStyle='#fff0cc';c.fillText('敌方增援入口 →',w-107,markerY+14);
  }
  c.restore();
  return{scale,scaleX,scaleY,ox,oy};
 }
 c.setTransform(dpr,0,0,dpr,0,0);
 drawTacticalTrails(c,battle,p);
 const friendlyHits=[];
 let markers=[];
 if(battle.scenicField){
  markers=drawCombatSquads(c,battle,p,base,camera.zoom,troop,selectedSquad,friendlyHits);
 }else{
  const sw=battle.units.length>250?18:battle.units.length>100?30:42,drawW=Math.max(battle.units.length>250?6:10,sw*scaleX),drawH=drawW*1.2;
  for(const u of battle.units){if(u.hp<=0)continue;const pose=u.walking?(Math.floor(battle.time*6+u.id)%2):0,x=ox+u.x*scaleX,y=oy+u.y*scaleY;const attackAge=battle.time-(u.lastAttack??-99),recoil=attackAge>=0&&attackAge<.16?Math.sin(attackAge/.16*Math.PI)*2:0,dir=u.attackTarget?Math.sign(u.attackTarget.x-u.x):1;if(x<base.ox-drawW||x>base.ox+W*base.scaleX+drawW||y<base.oy-drawH||y>base.oy+H*base.scaleY+drawH)continue;c.drawImage(troop(u.side,u.kind,pose,u.type),Math.round(x-drawW/2-dir*recoil),Math.round(y-drawH*.6),drawW,drawH);if(u.flash>0)ellipse(c,x,y,8*scaleX,8*scaleY,'#fff2bfa0');if(u.boost>0){c.strokeStyle='#b48b36';c.lineWidth=1;c.beginPath();c.arc(x,y,11*scaleX,0,Math.PI*2);c.stroke()}if(u.hp<u.maxHp*.5){c.fillStyle='#74422c';c.fillRect(x-7*scaleX,y+14*scaleY,14*scaleX,2);c.fillStyle='#c97943';c.fillRect(x-7*scaleX,y+14*scaleY,14*scaleX*Math.max(0,u.hp/u.maxHp),2)}}
  drawTacticalCues(c,battle,{scaleX,scaleY,ox,oy});
 }
 for(const e of battle.effects)if(e.kind==='attack')drawAttack(c,e,{scaleX,scaleY,ox,oy,zoom:camera.zoom});
 c.setTransform(dpr*scaleX,0,0,dpr*scaleY,dpr*ox,dpr*oy);
 for(const e of battle.effects){if(e.kind==='shot')line(c,[[e.x,e.y],[e.tx,e.ty]],e.side?'#a54c3980':'#3e657b80',2);else if(e.kind==='hit'){line(c,[[(e.tx??e.x)-6,(e.ty??e.y)-6],[(e.tx??e.x)+6,(e.ty??e.y)+6]],'#edc06e',3)}else if(e.kind==='heal'){c.fillStyle='#69874e';c.fillRect(e.x-2,e.y-10,4,20);c.fillRect(e.x-10,e.y-2,20,4)}}
 if(battle.rally){const {x,y}=battle.rally;c.strokeStyle=BLUE;c.lineWidth=3;c.setLineDash([6,6]);c.beginPath();c.ellipse(x,y,32,20,0,0,Math.PI*2);c.stroke();c.setLineDash([]);line(c,[[x,y],[x,y-70]],INK,3);c.fillStyle=BLUE;c.beginPath();c.moveTo(x,y-70);c.lineTo(x+40,y-60);c.lineTo(x,y-45);c.fill()}
 c.setTransform(dpr,0,0,dpr,0,0);
 drawHighlights(c,battle,p,base,camera.zoom);
 const numbers=battle.damageNumbers||[];
 drawDamageNumbers(c,battle.scenicField&&battle.units.length>200?numbers.slice(-18):numbers,p,base,camera.zoom);
 if(battle.scenicField)drawSquadStrength(c,markers,{...base,oy:base.oy+76,fieldHeight:base.fieldHeight-(battle.deployedTypes?.length?182:130)/base.scaleY},selectedSquad,friendlyHits);
 c.restore();
 drawTacticalHud(c,battle,{...base,...(battle.scenicField?scenicTacticsOrigin(canvas,w,h):{}),width:W*base.scaleX});
 return{scale,scaleX,scaleY,ox,oy,friendlyHits};
}
