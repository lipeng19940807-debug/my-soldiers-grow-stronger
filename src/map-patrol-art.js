import {asset} from './expedition-assets.js';

// Render-only motion memory: never written to a profile or save.
const tracks = new WeakMap();
export function patrolPose(previous, entity, time) {
  const dt = previous ? time - previous.time : 0;
  const dx = previous ? entity.x - previous.x : 0;
  const dy = previous ? entity.y - previous.y : 0;
  const distance = Math.hypot(dx, dy);
  const continuous = dt > 0 && dt < .6 && distance < 60;
  const moving = continuous && distance > .015;
  const heading = moving ? Math.atan2(dy, dx) + Math.PI / 2 : (previous?.heading ?? 0);
  // The valley model does not store a mode. Its actual 80/s chase speed,
  // rather than player proximity, distinguishes pursuit from 28/s patrol.
  const mode = entity.mode ?? (moving ? (distance / dt > 50 ? 'chase' : 'patrol') : (previous?.mode ?? 'patrol'));
  return {x:entity.x,y:entity.y,time,heading,mode,moving};
}
export function drawPatrol(c, entity, time, region='valley', ranges={patrol:55,chase:85}) {
  let memory = tracks.get(c); if (!memory) tracks.set(c, memory = new Map());
  const key = region + ':' + entity.id;
  const pose = patrolPose(memory.get(key), entity, time); memory.set(key, pose);
  const chase = pose.mode === 'chase';
  const art = asset('expedition/enemy-patrol.png');
  c.save(); c.translate(entity.x, entity.y);
  c.beginPath();c.arc(0,0,chase?ranges.chase:ranges.patrol,0,Math.PI*2);c.strokeStyle=chase?'#ad594c99':'#ad594c33';c.lineWidth=2;c.setLineDash([8,9]);c.stroke();c.setLineDash([]);
  c.fillStyle='#4d32272b'; c.beginPath(); c.ellipse(0,6,31,22,0,0,Math.PI*2); c.fill();
  c.save(); c.rotate(pose.heading);
  if (pose.moving) {
    // Three bounded dust marks, no particle allocations or offscreen buffers.
    c.fillStyle=chase?'#b6875480':'#b6875448';
    for(let i=0;i<3;i++){const phase=(time*(chase?3:1.5)+i/3)%1;c.beginPath();c.ellipse((i-1)*12,29+phase*12,2+phase*2,1.6+phase,0,0,Math.PI*2);c.fill();}
  }
  const bob=pose.moving?Math.sin(time*(chase?17:10))*.65:0;
  if(art)c.drawImage(art,-43,-46+bob,86,86);
  else { // Asset failure is an explicit troop badge, never stick soldiers.
    c.fillStyle='#873e31';c.strokeStyle='#e4c58d';c.lineWidth=2;c.beginPath();c.moveTo(0,-23);c.lineTo(20,-13);c.lineTo(17,13);c.lineTo(0,24);c.lineTo(-17,13);c.lineTo(-20,-13);c.closePath();c.fill();c.stroke();
  }
  c.restore();
  const label=chase?'敌军 · 追击':pose.mode==='return'?'敌军 · 返岗':'敌军 · 巡逻';
  c.font='bold 12px sans-serif';c.textAlign='center';c.textBaseline='middle';
  const w=c.measureText(label).width+14;c.fillStyle=chase?'#8d3024':'#633e30';c.fillRect(-w/2,39,w,19);c.fillStyle='#fff0c9';c.fillText(label,0,48.5);
  if(chase){c.fillStyle='#f9d18c';c.strokeStyle='#923427';c.lineWidth=2;c.beginPath();c.arc(31,-32,9,0,Math.PI*2);c.fill();c.stroke();c.fillStyle='#8d3024';c.font='bold 14px sans-serif';c.fillText('!',31,-31);}
  c.restore();return pose;
}
