// Local state cues, screen-space sizes stay legible without 1000 text bubbles.
export function drawTacticalCues(c,b,{scaleX,scaleY,ox,oy}){
 let count=0;
 for(const u of b.units){if(u.hp<=0||!['form','charge','rescue','ambush','kite','retreat'].includes(u.tactic)||++count>48)continue;
  const x=ox+u.x*scaleX,y=oy+u.y*scaleY,dir=u.side?-1:1;
  c.strokeStyle=u.tactic==='rescue'?'#38734e':u.tactic==='charge'?'#a86b16':u.side?'#a34235':'#346d91';c.lineWidth=1.3;c.beginPath();
  if(u.tactic==='rescue'){const v=b.byId?.get(u.rescueId);if(v){c.moveTo(x,y);c.lineTo(ox+v.x*scaleX,oy+v.y*scaleY);c.moveTo(x-3,y-5);c.lineTo(x+3,y-5);c.moveTo(x,y-8);c.lineTo(x,y-2)}}
  else if(u.tactic==='ambush'){c.moveTo(x-4,y+5);c.lineTo(x+4,y+5);c.moveTo(x-4,y+3);c.lineTo(x-4,y+5);c.moveTo(x+4,y+3);c.lineTo(x+4,y+5)}
  else{const retreating=['kite','retreat'].includes(u.tactic),dx=retreating&&u.tacticalGoal?(u.tacticalGoal.x-u.x)*scaleX:dir,dy=retreating&&u.tacticalGoal?(u.tacticalGoal.y-u.y)*scaleY:0,len=Math.hypot(dx,dy)||1,vx=dx/len,vy=dy/len;c.moveTo(x-3*vx,y+5-3*vy);c.lineTo(x+3*vx,y+5+3*vy);c.lineTo(x-3*vy,y+5+3*vx);c.moveTo(x+3*vx,y+5+3*vy);c.lineTo(x+3*vy,y+5-3*vx)}c.stroke();
 }
}
// Fixed screen-space HUD. Called after world clipping is restored.
export function drawTacticalHud(c,b,{ox,oy,width=340}){
 const n=b.tacticalCounts;if(!n||b.phase==='deploy')return;
 const label=[['form','结阵'],['charge','冲锋'],['rescue','救援'],['ambush','伏击'],['kite','拉距'],['retreat','后撤']].filter(([k])=>n[k]).map(([k,v])=>`${v} ${n[k]}`).join(' · ');
 if(label){c.save();c.textAlign='left';c.textBaseline='alphabetic';c.font='11px sans-serif';c.fillStyle='#f5e6ccee';c.fillRect(ox,oy+3,Math.min(width,c.measureText(label).width+12),17);c.fillStyle='#493a29';c.fillText(label,ox+5,oy+16,Math.max(1,width-10));c.restore()}
}
