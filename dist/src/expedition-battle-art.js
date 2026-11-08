import {cameraProjection,createFieldCamera} from './field-camera.js';
import {drawDamageNumbers} from './field-damage.js';
import {drawTacticalCues,drawTacticalHud} from './field-tactics-art.js';
import {drawAttack} from './field-attack-visuals.js';
import {treeHas} from './tree-progression.js';
import {TREE_ART_FRAMES} from './tree-art-frames.js';
import {asset} from './expedition-assets.js';
const W=1600,H=900,INK='#493a29',BLUE='#365f7b',RED='#993f2d';
const backgrounds=new Map(),sprites=new Map();
function line(c,pts,color=INK,width=2){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()}
function ellipse(c,x,y,rx,ry,color,stroke){c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.4;c.stroke()}}
function seeded(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function tree(c,x,y,r,rand){ellipse(c,x+5,y+8,r,r*.7,'#4b472632');for(let i=0;i<9;i++){const a=i*2.4,rr=r*(.26+rand()*.22);ellipse(c,x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.45,rr,rr*.9,i%3===0?'#a6a270':i%3===1?'#7c8450':'#93935c',INK)}line(c,[[x-4,y+12],[x+4,y-5]],'#646345',2)}
function background(terrain,ground){const key=terrain+(ground?'art':'fallback');if(backgrounds.has(key))return backgrounds.get(key);const canvas=document.createElement('canvas');canvas.width=W;canvas.height=H;const c=canvas.getContext('2d'),rand=seeded(83);
 if(terrain==='forest'){c.fillStyle='#667d4630';c.fillRect(0,0,W,300);for(let i=0;i<72;i++)tree(c,rand()*W,40+rand()*210,18+rand()*12,rand);c.font='20px serif';c.fillStyle='#3f5737';c.fillText('林地 · 移速降低 / 远程掩护',615,280)}
 if(terrain==='bridge'){c.fillStyle='#526f6b';c.fillRect(761,0,78,H);c.fillStyle='#8fa5a0';c.fillRect(770,0,60,H);for(let y=0;y<H;y+=33){line(c,[[781,y],[786,y+12],[780,y+24]],'#d6dfc17a',2);line(c,[[812,y+10],[818,y+22]],'#d6dfc17a',2)}c.fillStyle='#bdab81';c.strokeStyle=INK;c.lineWidth=3;c.fillRect(746,350,108,200);c.strokeRect(746,350,108,200);for(let y=355;y<550;y+=20){line(c,[[750,y],[850,y]],'#6e6049',2);line(c,[[y%40?782:815,y],[y%40?782:815,y+20]],'#8e7b56',1)}for(const y of[350,543]){c.fillStyle='#e3d0a2';c.fillRect(740,y,120,7);c.strokeRect(740,y,120,7)}}
 backgrounds.set(key,canvas);return canvas}
/** Cached tiny ink sprites: two teams × three roles × two animation poses. */
function troop(side,kind,pose,type){const art=type<3?asset('expedition/atlas.png'):type>=14?asset('tree/troops.png'):null;const key=`${side}-${kind}-${pose}-${type}-${art?'art':'ink'}`;if(sprites.has(key))return sprites.get(key);const a=document.createElement('canvas');a.width=40;a.height=48;const c=a.getContext('2d'),color=side?RED:BLUE;if(art){const f=type<3?{x:type*art.naturalWidth/3,y:0,w:art.naturalWidth/3,h:art.naturalHeight/2}:TREE_ART_FRAMES.U.frames[type-14],scale=Math.min(39/f.w,44/f.h);c.drawImage(art,f.x,f.y,f.w,f.h,(40-f.w*scale)/2,(46-f.h*scale)/2+pose,f.w*scale,f.h*scale);if(side){c.globalCompositeOperation='source-atop';c.fillStyle='#b6432850';c.fillRect(0,0,40,48);c.globalCompositeOperation='source-over'}c.fillStyle=color;c.fillRect(16,44,8,2);sprites.set(key,a);return a}c.translate(20,24);ellipse(c,1,10,10,4,'#59442e35');line(c,[[-3,3],[-4-pose,11]],'#3c342c',3);line(c,[[3,3],[5+pose,10]],'#3c342c',3);ellipse(c,0,0,7,9,color,INK);ellipse(c,-1,-6,5,5,'#d9bd8a',INK);ellipse(c,0,-9,6,3,side?'#913e2e':'#456980',INK);line(c,[[-4,-9],[4,-9]],'#d1c190',1);line(c,[[-5,0],[6,0]],'#cbb885',1.4);if(kind==='shield'){ellipse(c,5,3,6,8,color,INK);line(c,[[5,-3],[5,9]],'#d6bc80',1.5);ellipse(c,5,3,1.4,1.4,'#ead9aa');line(c,[[-8,-17],[-8,10]],INK,2);line(c,[[-11,-12],[-8,-19],[-5,-12]],'#d2d3bb',2)}else if(kind==='ranged'){c.strokeStyle='#5e432c';c.lineWidth=2;c.beginPath();c.arc(4,0,11,-1.1,1.1);c.stroke();line(c,[[9,-10],[9,10]],'#dfca95',1);line(c,[[1,0],[13,0]],'#433521',1.5)}else{line(c,[[8,-17],[8,10]],'#5d4932',2);line(c,[[5,-14],[8,-20],[11,-14]],'#d5d1ad',2);line(c,[[2,-2],[8,2]],color,3)}sprites.set(key,a);return a}
function cover(c,cv){c.save();c.translate(cv.x,cv.y);c.globalAlpha=cv.hp>0?1:.3;if(cv.material==='stone'){for(let y=-40;y<=40;y+=16){c.fillStyle='#77766a';c.fillRect(-15,y,30,13);c.strokeStyle='#49493f';c.lineWidth=2;c.strokeRect(-15,y,30,13);c.fillStyle='#a5a18b';c.fillRect(-12,y+2,24,3)}}else{line(c,[[-6,-45],[-6,45]],'#8f653c',12);line(c,[[5,-45],[5,45]],'#cfaa65',6);for(let y=-40;y<=40;y+=16){line(c,[[-14,y+7],[13,y-7]],INK,5);line(c,[[-14,y+6],[13,y-8]],'#c6a269',3)}}if(cv.hp<cv.maxHp&&cv.hp>0){c.fillStyle='#6b5036';c.fillRect(-17,54,34,4);c.fillStyle='#b4ac62';c.fillRect(-17,54,34*cv.hp/cv.maxHp,4)}c.restore()}
export function fieldProjection(w,h){const top=h<500?92:116,bottom=h<500?100:112,ox=w<740?46:54,oy=top;return {scale:(w-ox*2)/W,scaleX:(w-ox*2)/W,scaleY:Math.max(100,h-top-bottom)/H,ox,oy}}
export function drawField(canvas,battle,camera=createFieldCamera()){
 const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(globalThis.devicePixelRatio||1,2);if(!w||!h)return{scale:1,ox:0,oy:0};if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)}
 const c=canvas.getContext('2d'),ground=asset('expedition/battle-ground.png');c.setTransform(dpr,0,0,dpr,0,0);if(ground)c.drawImage(ground,0,0,w,h);else{c.fillStyle='#dec394';c.fillRect(0,0,w,h)}
 // One continuous battlefield; logical coordinates stay uniform for accurate input.
 const base=fieldProjection(w,h),{scale,scaleX,scaleY,ox,oy}=cameraProjection(base,camera);
 c.save();c.beginPath();c.rect(base.ox,base.oy,1600*base.scaleX,900*base.scaleY);c.clip();
 c.translate(ox,oy);c.scale(scaleX,scaleY);c.drawImage(background(battle.terrain,ground),0,0);
 if(battle.phase==='deploy'){c.fillStyle='#436b8624';c.fillRect(100,60,490,780);c.strokeStyle='#406f93';c.lineWidth=3;c.setLineDash([12,9]);c.strokeRect(240,80,350,740);c.setLineDash([]);c.fillStyle='#a14c2920';c.fillRect(1100,60,400,780);c.strokeStyle='#ab6449';c.setLineDash([12,9]);c.strokeRect(1100,60,400,780);c.setLineDash([])}
 if(treeHas(battle.profile,'B02')){c.strokeStyle='#a24536';c.lineWidth=3;c.setLineDash([8,7]);c.strokeRect(1100,60,400,780);c.setLineDash([]);c.fillStyle='#743b30';c.font='bold 26px serif';c.fillText('敌方增援入口',1140,44)}
 for(const cv of battle.covers)cover(c,cv);
 // Project units once in screen space instead of 1000 save/translate/scale/restore stacks.
 c.setTransform(dpr,0,0,dpr,0,0);
 const sw=battle.units.length>250?18:battle.units.length>100?30:42,drawW=sw*scaleX,drawH=drawW*1.2;
 for(const u of battle.units){if(u.hp<=0)continue;const pose=u.walking?(Math.floor(battle.time*6+u.id)%2):0,x=ox+u.x*scaleX,y=oy+u.y*scaleY;const attackAge=battle.time-(u.lastAttack??-99),recoil=attackAge>=0&&attackAge<.16?Math.sin(attackAge/.16*Math.PI)*2:0,dir=u.attackTarget?Math.sign(u.attackTarget.x-u.x):1;if(x<base.ox-drawW||x>base.ox+1600*base.scaleX+drawW||y<base.oy-drawH||y>base.oy+900*base.scaleY+drawH)continue;c.drawImage(troop(u.side,u.kind,pose,u.type),Math.round(x-drawW/2-dir*recoil),Math.round(y-drawH*.6),drawW,drawH);if(u.flash>0)ellipse(c,x,y,8*scaleX,8*scaleY,'#fff2bfa0');if(u.boost>0){c.strokeStyle='#b48b36';c.lineWidth=1;c.beginPath();c.arc(x,y,11*scaleX,0,Math.PI*2);c.stroke()}if(u.hp<u.maxHp*.5){c.fillStyle='#74422c';c.fillRect(x-7*scaleX,y+14*scaleY,14*scaleX,2);c.fillStyle='#c97943';c.fillRect(x-7*scaleX,y+14*scaleY,14*scaleX*Math.max(0,u.hp/u.maxHp),2)}}
 drawTacticalCues(c,battle,{scaleX,scaleY,ox,oy});
 for(const e of battle.effects)if(e.kind==='attack')drawAttack(c,e,{scaleX,scaleY,ox,oy,zoom:camera.zoom});
 c.setTransform(dpr*scaleX,0,0,dpr*scaleY,dpr*ox,dpr*oy);
 for(const e of battle.effects){if(e.kind==='shot')line(c,[[e.x,e.y],[e.tx,e.ty]],e.side?'#a54c3980':'#3e657b80',2);else if(e.kind==='hit'){line(c,[[(e.tx??e.x)-6,(e.ty??e.y)-6],[(e.tx??e.x)+6,(e.ty??e.y)+6]],'#edc06e',3)}else if(e.kind==='heal'){c.fillStyle='#69874e';c.fillRect(e.x-2,e.y-10,4,20);c.fillRect(e.x-10,e.y-2,20,4)}}
 if(battle.rally){const {x,y}=battle.rally;c.strokeStyle=BLUE;c.lineWidth=3;c.setLineDash([6,6]);c.beginPath();c.ellipse(x,y,32,20,0,0,Math.PI*2);c.stroke();c.setLineDash([]);line(c,[[x,y],[x,y-70]],INK,3);c.fillStyle=BLUE;c.beginPath();c.moveTo(x,y-70);c.lineTo(x+40,y-60);c.lineTo(x,y-45);c.fill()}
 c.setTransform(dpr,0,0,dpr,0,0);drawDamageNumbers(c,battle.damageNumbers||[],{scaleX,scaleY,ox,oy},base,camera.zoom);c.restore();
 drawTacticalHud(c,battle,{...base,width:1600*base.scaleX});
 return{scale,scaleX,scaleY,ox,oy};
}
