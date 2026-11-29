import {drawCamp,drawProductionLabels,productionPositions} from './map-camp-art.js';
import {drawMapLandmark} from './map-landmarks.js';
import {drawBuildingLabel,drawArmyRing,drawArmyBadge,drawIncomePulse,drawBuildingFocus} from './map-building-ui.js';
import {drawPatrol} from './map-patrol-art.js';
import {asset,sprite,unitPortrait} from './expedition-assets.js';
import {activePosition,WORLD,TERRAIN,CAMP,getWorldEntities,getFog,armySummary} from './expedition.js';
const ink='#4a4031',blue='#486a89',red='#a25743';
function rng(seed){return()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}}
function circle(c,x,y,r,fill,stroke=ink){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}}
function line(c,pts,color,width=1){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.lineJoin='round';c.stroke()}
function tree(c,x,y,r=17){circle(c,x+3,y+5,r,'#675e4520',null);circle(c,x,y,r,'#8b9262');circle(c,x-r*.35,y-r*.3,r*.64,'#9ba477',null);line(c,[[x-r*.6,y+r*.3],[x+r*.25,y-r*.4]],'#697451',1)}
function squad(c,x,y,color,time=0,big=false){c.save();c.translate(x,y);c.fillStyle='#34302a2b';c.beginPath();c.ellipse(0,10,30,16,0,0,7);c.fill();for(let i=0;i<5;i++){const dx=(i%3-1)*12,dy=Math.floor(i/3)*15-6,sy=Math.sin(time*6+i)*1.1;circle(c,dx,dy+sy,5,color);circle(c,dx,dy-5+sy,3.5,'#ead4ab');line(c,[[dx+6,dy-8],[dx+6,dy+8]],ink,1.7)}line(c,[[5,0],[5,-38]],ink,2.5);c.fillStyle=color;c.beginPath();c.moveTo(6,-38);c.lineTo(28,-31);c.lineTo(6,-23);c.closePath();c.fill();c.stroke();if(big){c.strokeStyle='#f7e6ae';c.lineWidth=3;c.beginPath();c.ellipse(0,10,35,21,0,0,7);c.stroke()}c.restore()}
const mapLayers=new Map();
function mapLayer(){if(mapLayers.has('world'))return mapLayers.get('world');const a=document.createElement('canvas');a.width=WORLD.width;a.height=WORLD.height;const c=a.getContext('2d'),rand=rng(44);c.fillStyle='#cabe9a';c.fillRect(0,0,a.width,a.height);for(let i=0;i<7000;i++){c.fillStyle=i%3?'#645d3120':'#f6e6bc40';c.fillRect(rand()*1800,rand()*1100,rand()*3+1,1)}
 for(const [x,y,rx,ry]of[[250,250,210,170],[570,150,160,140],[1230,750,260,180],[1530,480,180,150]]){c.fillStyle='#7e8b5b30';c.beginPath();c.ellipse(x,y,rx,ry,0,0,7);c.fill();for(let i=0;i<70;i++){const ang=rand()*7,r=Math.sqrt(rand());tree(c,x+Math.cos(ang)*rx*r,y+Math.sin(ang)*ry*r,12+rand()*11)}}
 const r=TERRAIN.river;c.fillStyle='#7699a3';c.fillRect(r.x,0,r.width,1100);c.fillStyle='#b6c5b4';c.fillRect(r.x-8,0,8,1100);c.fillRect(r.x+r.width,0,8,1100);for(let i=0;i<160;i++){const x=r.x+rand()*r.width,y=rand()*1100;line(c,[[x,y],[x+12,y-3]],'#d8dfca90',1)}
 const road=[[CAMP.x,CAMP.y],[375,765],[630,710],[710,560],[885,555],[1060,550],[1130,310],[1550,190]];line(c,road,'#897858',44);line(c,road,'#d7c49a',37);line(c,[[640,715],[640,250]],'#d7c49a',28);line(c,[[1110,550],[1480,850]],'#d7c49a',28);
 for(const b of TERRAIN.bridges){c.fillStyle='#b29366';c.strokeStyle=ink;c.lineWidth=3;c.fillRect(b.x,b.y+15,b.width,b.height-30);c.strokeRect(b.x,b.y+15,b.width,b.height-30);for(let x=b.x+8;x<b.x+b.width;x+=12)line(c,[[x,b.y+15],[x,b.y+b.height-15]],'#6a583e',2);line(c,[[b.x,b.y+15],[b.x+b.width,b.y+15]],ink,4);line(c,[[b.x,b.y+b.height-15],[b.x+b.width,b.y+b.height-15]],ink,4)}
 for(const r of TERRAIN.rocks){c.save();c.translate(r.x,r.y);c.beginPath();for(let i=0;i<8;i++){const an=i*Math.PI/4,rr=r.r*(.8+rand()*.2);i?c.lineTo(Math.cos(an)*rr,Math.sin(an)*rr):c.moveTo(Math.cos(an)*rr,Math.sin(an)*rr)}c.closePath();c.fillStyle='#a59e89';c.fill();c.strokeStyle='#665d4b';c.lineWidth=3;c.stroke();line(c,[[-r.r*.5,0],[0,-r.r*.5],[r.r*.4,r.r*.3]],'#d2c7aa',5);c.restore()}
 mapLayers.set('world',a);return a}
export function worldTransform(canvas,p,{overview=false}={}){const w=canvas.clientWidth,h=canvas.clientHeight;const scale=overview?Math.min(w/WORLD.width,h/WORLD.height):Math.max(w/950,h/580);const vw=w/scale,vh=h/scale;return{w,h,scale,x:Math.max(0,Math.min(WORLD.width-vw,activePosition(p).x-vw*.47)),y:Math.max(0,Math.min(WORLD.height-vh,activePosition(p).y-vh*.54)),vw,vh}}
let fogKey='',fogCanvas=null;
function fogLayer(p){const key=p.expedition.explored.join(',');if(fogCanvas&&key===fogKey)return fogCanvas;fogKey=key;fogCanvas??=document.createElement('canvas');fogCanvas.width=WORLD.width;fogCanvas.height=WORLD.height;const c=fogCanvas.getContext('2d');c.fillStyle='#d0c4a6';c.fillRect(0,0,WORLD.width,WORLD.height);const random=rng(912);for(let i=0;i<300;i++){c.fillStyle=i%2?'#f4e8cc18':'#79694508';c.beginPath();c.ellipse(random()*WORLD.width,random()*WORLD.height,35+random()*90,15+random()*40,random()*3,0,7);c.fill()}c.globalCompositeOperation='destination-out';for(const id of p.expedition.explored){const x=id%18*100+50,y=Math.floor(id/18)*100+50,g=c.createRadialGradient(x,y,55,x,y,96);g.addColorStop(0,'rgba(0,0,0,1)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x-96,y-96,192,192)}c.globalCompositeOperation='source-over';return fogCanvas}
export function drawWorld(canvas,p,{time=0,target=null,overview=false,incomePulse=null,focus=null}={}){const t=worldTransform(canvas,p,{overview}),dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(t.w*dpr)||canvas.height!==Math.round(t.h*dpr)){canvas.width=t.w*dpr;canvas.height=t.h*dpr}const c=canvas.getContext('2d');c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#aba087';c.fillRect(0,0,t.w,t.h);c.scale(t.scale,t.scale);c.translate(-t.x,-t.y);const ground=asset('expedition/world-ground.webp');c.drawImage(ground||mapLayer(),0,0,WORLD.width,WORLD.height);
 if(target){circle(c,target.x,target.y,10,'#d6deca');c.strokeStyle='#4d6f8e';c.lineWidth=3;c.stroke();}
 const player=p.expedition.player;
 const entities=getWorldEntities(p).filter(e=>e.visible&&!(e.kind==='patrol'&&!e.alive)&&!(e.kind==='event'&&e.claimed)).sort((a,b)=>a.y-b.y);
 let campStage='';
 for(const e of entities){
  if(e.kind==='camp')campStage=drawCamp(c,e,p,focus);
  else if(e.kind==='patrol')drawPatrol(c,e,time,'valley');
  else drawMapLandmark(c,e,time,'valley');
  if(e.kind!=='patrol')drawBuildingFocus(c,e,focus);
 }
 for(const e of entities){
  if(e.kind==='patrol')continue;
  if(e.kind==='camp'){
   const labelBottom=drawProductionLabels(c,e,p);
   drawBuildingLabel(c,e,player,{faction:'friendly',state:campStage,offset:Math.max(61,labelBottom-e.y+6)});
   if(incomePulse)drawIncomePulse(c,e,incomePulse,productionPositions(e));
  }else{
   const stronghold=e.kind==='fort'||e.kind==='frontier';
   const owned=e.cleared||e.completed;
   drawBuildingLabel(c,e,player,{faction:stronghold?(owned?'friendly':'enemy'):'neutral',state:owned?'已攻克':''});
  }
 }
 c.drawImage(fogLayer(p),0,0);
 drawArmyRing(c,player);
 if(!sprite(c,5,player.x-42,player.y-58,84,84))squad(c,player.x,player.y,blue,time,true);
 drawArmyBadge(c,player,armySummary(p).deployed);
 return t}
export function drawField(canvas,battle){const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){canvas.width=w*dpr;canvas.height=h*dpr}const c=canvas.getContext('2d'),s=Math.min(w/1600,h/900),ox=(w-1600*s)/2,oy=(h-900*s)/2;c.setTransform(dpr,0,0,dpr,0,0);c.fillStyle='#b7ac8c';c.fillRect(0,0,w,h);c.translate(ox,oy);c.scale(s,s);c.fillStyle='#d3c6a2';c.fillRect(0,0,1600,900);const rand=rng(7);for(let i=0;i<600;i++){c.fillStyle='#79734120';c.fillRect(rand()*1600,rand()*900,4,2)}
 if(battle.terrain==='forest')for(let i=0;i<75;i++)tree(c,rand()*1600,rand()*250,15+rand()*14);
 if(battle.terrain==='bridge'){c.fillStyle='#7c9b9f';c.fillRect(770,0,60,900);c.fillStyle='#aa8d61';c.fillRect(750,350,100,200);for(let y=355;y<545;y+=15)line(c,[[750,y],[850,y]],ink,2)}
 if(battle.phase==='deploy'){c.fillStyle='#5d7f9c25';c.fillRect(120,70,470,760);c.strokeStyle='#547b99';c.setLineDash([12,10]);c.lineWidth=3;c.strokeRect(240,80,350,740);c.setLineDash([])}
 for(const cv of battle.covers){if(cv.hp<=0)continue;c.fillStyle='#9c8052';c.strokeStyle=ink;c.lineWidth=2;c.fillRect(cv.x-8,cv.y-48,16,96);c.strokeRect(cv.x-8,cv.y-48,16,96);for(let y=-40;y<45;y+=16)line(c,[[cv.x-13,cv.y+y],[cv.x+13,cv.y+y]],ink,2)}
 for(const u of battle.units){c.fillStyle=u.flash>0?'#fff3ce':u.side?red:blue;c.beginPath();c.ellipse(u.x,u.y,7.5,u.kind==='shield'?10:8,0,0,7);c.fill();c.strokeStyle='#38372a';c.lineWidth=1;c.stroke();circle(c,u.x,u.y-6,3.5,'#dfc596',null);if(u.kind==='ranged')line(c,[[u.x+5,u.y-7],[u.x+9,u.y],[u.x+5,u.y+7]],ink,1);else line(c,[[u.x+6,u.y-10],[u.x+6,u.y+7]],ink,1);if(u.hp<u.maxHp*.5){c.fillStyle='#ac5949';c.fillRect(u.x-5,u.y+10,10,2)}}
 for(const e of battle.effects){if(e.kind==='shot')line(c,[[e.x,e.y],[e.tx,e.ty]],e.side?'#b66c44aa':'#536c8aaa',1.5);else if(e.kind==='hit')circle(c,e.tx??e.x,e.ty??e.y,6,'#dfbf7960',null);else if(e.kind==='heal')circle(c,e.x,e.y,12,'#74a66855','#5e9b58');else if(['aegis','parry','brace','stagger'].includes(e.kind))circle(c,e.x,e.y,10,'#b9d9cc66','#62948b')}
 if(battle.rally){line(c,[[battle.rally.x,battle.rally.y],[battle.rally.x,battle.rally.y-30]],blue,3);c.fillStyle=blue;c.fillRect(battle.rally.x,battle.rally.y-30,20,12)}return {scale:s,ox,oy}}
export function armyPortrait(canvas,type){const c=canvas.getContext('2d');canvas.width=92;canvas.height=76;c.clearRect(0,0,92,76);circle(c,46,41,22,'#d7c4a0',null);c.fillStyle='#4a6c89';c.fillRect(35,35,22,23);circle(c,46,27,11,'#dcc49d');line(c,[[35,24],[57,24]],ink,5);line(c,[[38,59],[34,70]],ink,5);line(c,[[53,59],[59,70]],ink,5);if(type%3===2){circle(c,30,46,13,'#ab9671')}else if(type%3===1)line(c,[[65,27],[73,47],[65,66]],ink,3);else line(c,[[67,15],[67,66]],ink,4)}
