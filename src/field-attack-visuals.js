// Presentation only. Never consumes combat random numbers or changes hit timing.
export const ATTACK_STYLES=['club','stone','shield','qi','bullet','slash','qi','bomb','axe','hammer','spear','javelin','stone','arrow','axe','stone','shield','herb','spear','hammer','arrow','slash','slash','shield','bolt','talisman','spear','lance','sword','qi','bullet','bomb','shield','flame'];
export function attackVisual(u,t){
 const style=u.type===11&&!u.ranged?'spear':ATTACK_STYLES[u.type]||'club';
 const flight=u.type===33?.65:u.ranged?(style==='bullet'?.1:style==='stone'||style==='bomb'?.36:.24):0;
 return {kind:'attack',style,type:u.type,side:u.side,x:u.x,y:u.y,tx:t.x,ty:t.y,flight,duration:flight+(u.type===33?.30:.16),life:flight+(u.type===33?.30:.16)};
}
// Fixed ground telegraph and burst share the same immutable impact point as the spell.
// Drawing adds no simulation state, effects, timers or random calls.
function drawFlameGround(c,e,p,tx,ty,travel,age){
 const rx=45*p.scaleX,ry=45*p.scaleY;
 c.save();c.lineWidth=1.8;c.strokeStyle=e.side?'#b74729':'#c56e2b';
 if(travel<1){
  c.globalAlpha=.15+travel*.12;c.fillStyle='#e9863b';c.beginPath();c.ellipse(tx,ty,rx,ry,0,0,Math.PI*2);c.fill();
  c.globalAlpha=.65;c.beginPath();c.ellipse(tx,ty,rx,ry,0,0,Math.PI*2);c.stroke();
  // This inner ring contracts to the fixed center during the full 0.65s warning.
  const countdown=Math.max(.07,1-travel);c.globalAlpha=.9;c.strokeStyle='#ffe29c';c.lineWidth=2.4;
  c.beginPath();c.ellipse(tx,ty,rx*countdown,ry*countdown,0,0,Math.PI*2);c.stroke();
 }else{
  const progress=Math.min(1,Math.max(0,(age-e.flight)/(e.duration-e.flight))),fade=1-progress;
  c.globalAlpha=.65*fade;c.fillStyle='#f2a044';c.beginPath();c.ellipse(tx,ty,rx*(.35+.65*progress),ry*(.35+.65*progress),0,0,Math.PI*2);c.fill();
  c.globalAlpha=fade;c.strokeStyle='#ffd78b';c.lineWidth=2.5;c.beginPath();c.ellipse(tx,ty,rx*(.65+.35*progress),ry*(.65+.35*progress),0,0,Math.PI*2);c.stroke();
  // Five bounded flame tongues: orange bodies with bright cores, never per-target particles.
  for(let i=0;i<5;i++){
   const a=i*Math.PI*2/5,fx=tx+Math.cos(a)*rx*.42,fy=ty+Math.sin(a)*ry*.3;
   const h=(15+8*Math.sin(Math.PI*progress))*Math.min(1.8,Math.sqrt(p.zoom||1)),w=h*.3;
   c.fillStyle='#e56b2b';c.beginPath();c.moveTo(fx-w,fy);c.quadraticCurveTo(fx-w*1.3,fy-h*.45,fx,fy-h);c.quadraticCurveTo(fx+w*.2,fy-h*.4,fx+w,fy-h*.3);c.quadraticCurveTo(fx+w*1.2,fy+h*.2,fx-w,fy);c.fill();
   c.fillStyle='#ffe6a0';c.beginPath();c.moveTo(fx-w*.4,fy);c.quadraticCurveTo(fx-w*.3,fy-h*.3,fx,fy-h*.52);c.quadraticCurveTo(fx+w*.65,fy-h*.1,fx-w*.4,fy);c.fill();
  }
 }
 c.restore();
}
export function drawAttack(c,e,p){
 const age=Math.max(0,e.duration-e.life),travel=e.flight?Math.min(1,age/e.flight):1;
 const sx=p.ox+e.x*p.scaleX,sy=p.oy+e.y*p.scaleY,tx=p.ox+e.tx*p.scaleX,ty=p.oy+e.ty*p.scaleY;
 const angle=Math.atan2(ty-sy,tx-sx),arc=['stone','bomb','javelin'].includes(e.style)?Math.sin(travel*Math.PI)*Math.min(25,Math.hypot(tx-sx,ty-sy)*.2):0;
 const x=sx+(tx-sx)*travel,y=sy+(ty-sy)*travel-arc;
 const visualScale=Math.min(1.8,Math.sqrt(p.zoom||1));
 const ink='#493c2c',team=e.side?'#a14c36':'#365f7b';
 c.save();
 if(e.type===33){drawFlameGround(c,e,p,tx,ty,travel,age);if(travel>=1){c.restore();return}}
 if(e.type===31){c.save();c.strokeStyle='#a48546';c.globalAlpha=travel<1?.35:.7;c.lineWidth=1.5;c.beginPath();c.ellipse(tx,ty,42*p.scaleX,42*p.scaleY,0,0,Math.PI*2);c.stroke();c.restore()}
 c.lineCap='round';c.lineJoin='round';
 if(e.flight&&travel<1){
  if(arc){c.fillStyle='#46382830';c.beginPath();c.ellipse(x,y+arc+3,3.5,1.5,0,0,7);c.fill()}
  c.translate(x,y);c.scale(visualScale,visualScale);c.rotate(angle);c.strokeStyle=ink;c.lineWidth=1.2;
  if(e.style==='stone'||e.style==='bomb'){
   c.rotate(age*7);c.fillStyle=e.style==='bomb'?'#705640':'#969285';c.beginPath();c.moveTo(-4,-2);c.lineTo(-1,-4);c.lineTo(3,-3);c.lineTo(4,1);c.lineTo(1,4);c.lineTo(-3,3);c.closePath();c.fill();c.stroke();c.strokeStyle='#ddd3b4';c.beginPath();c.moveTo(-2,-2);c.lineTo(1,-2);c.stroke();
   if(e.style==='bomb'){c.strokeStyle='#d3a34f';c.beginPath();c.moveTo(1,-4);c.lineTo(3,-7);c.stroke()}
  }else if(['arrow','bolt','javelin','sword'].includes(e.style)){
   const len=e.style==='javelin'?19:e.style==='bolt'?10:15;
   c.strokeStyle=e.style==='sword'?'#92b5ae':'#70522e';c.lineWidth=e.style==='sword'?2.5:1.5;c.beginPath();c.moveTo(-len/2,0);c.lineTo(len/2,0);c.stroke();c.fillStyle=e.style==='sword'?'#e0e5ce':'#aaa99a';c.beginPath();c.moveTo(len/2+3,0);c.lineTo(len/2-3,-2.5);c.lineTo(len/2-3,2.5);c.closePath();c.fill();c.strokeStyle=ink;c.stroke();c.beginPath();c.moveTo(-len/2+3,-3);c.lineTo(-len/2+3,3);c.stroke();
   if(e.style==='sword'){c.strokeStyle='#74aea36a';c.beginPath();c.moveTo(-len/2,0);c.lineTo(-len,0);c.stroke()}
  }else if(e.style==='talisman'||e.style==='herb'||e.style==='flame'){
   c.fillStyle=e.style==='herb'?'#71905b':e.style==='flame'?'#e48a42':'#d1ad59';c.fillRect(-4,-3,8,6);c.strokeRect(-4,-3,8,6);c.strokeStyle=team;c.beginPath();c.moveTo(-1,-2);c.lineTo(1,2);c.stroke();
  }else{c.strokeStyle=e.style==='bullet'?'#d3a14c':'#8eb9af';c.lineWidth=e.style==='bullet'?2:3;c.beginPath();c.moveTo(-5,0);c.lineTo(3,0);c.stroke();c.fillStyle=ink;c.fillRect(2,-1,2,2)}
 }else{
  const fade=Math.max(0,1-(age-e.flight)/.16);c.globalAlpha=fade;c.translate(tx,ty);c.scale(visualScale,visualScale);c.rotate(angle);
  if(e.flight){const dust=e.style==='stone'||e.style==='bomb';c.strokeStyle=dust?'#8c744e':e.style==='sword'||e.style==='qi'?'#75a79b':'#c5a06b';c.lineWidth=1.3;const r=3+(1-fade)*7;for(let i=0;i<4;i++){const a=i*1.57+.35;c.beginPath();c.moveTo(Math.cos(a)*r*.45,Math.sin(a)*r*.45);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);c.stroke()}}
  else{if(['slash','axe','sword'].includes(e.style)){c.strokeStyle='#b48e4c';c.lineWidth=5;c.beginPath();c.arc(-5,0,12,-1.25,1.25);c.stroke();c.strokeStyle='#fff1c4';c.lineWidth=2;c.beginPath();c.arc(-5,0,12,-1.25,1.25);c.stroke();}c.strokeStyle=['spear','lance'].includes(e.style)?'#c8c7af':e.style==='shield'?'#8c9c9e':'#d4bd87';c.lineWidth=e.style==='hammer'||e.style==='club'?3:2;c.beginPath();if(['spear','lance'].includes(e.style)){c.moveTo(-14,0);c.lineTo(5,0)}else{c.arc(-4,0,9,-1.1,1.1)}c.stroke();c.strokeStyle=ink;c.lineWidth=1;c.beginPath();c.moveTo(-3,-3);c.lineTo(3,3);c.stroke()}
 }
 c.restore();
}
