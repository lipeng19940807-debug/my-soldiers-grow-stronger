import {CAPTURE_RADIUS,objectiveControlRadius,objectiveCaptureSeconds} from './field-objectives.js';

const neutral={cloth:'#a17a35',edge:'#ffdc89'};
const teams=[{cloth:'#185b6d',edge:'#83eced'},{cloth:'#923e31',edge:'#ffb398'}];
const colors=side=>teams[side]??neutral;

export function drawFieldObjectives(c,points,p,battle={}){
 c.save();
 c.lineJoin='round';
 for(const point of points??[]){
  const x=p.ox+point.x*p.scaleX,y=p.oy+point.y*p.scaleY;
  const rx=CAPTURE_RADIUS*p.scaleX,ry=CAPTURE_RADIUS*p.scaleY;
  const {edge,cloth}=colors(point.owner);
  if(point.owner!==null){
   c.beginPath();
   const radius=objectiveControlRadius(battle,point.owner);
   c.ellipse(x,y,radius*p.scaleX,radius*p.scaleY,0,0,Math.PI*2);
   c.strokeStyle=edge+'86';c.lineWidth=1;c.setLineDash([3,5]);c.stroke();c.setLineDash([]);
  }
  // Project the true capture circle, so a unit crossing the painted edge counts immediately.
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);
  c.fillStyle=cloth+'1e';c.fill();
  c.strokeStyle='#49392195';c.lineWidth=3;c.stroke();
  c.strokeStyle=edge+'de';c.lineWidth=1.4;c.stroke();
  if(point.challenger!==null){
   const progress=Math.min(1,point.heldSeconds/objectiveCaptureSeconds(battle,point.challenger));
   c.beginPath();c.ellipse(x,y,rx,ry,0,Math.PI/2,Math.PI/2+progress*Math.PI*2);
   c.strokeStyle=colors(point.challenger).edge;c.lineWidth=3.5;c.stroke();
  }
  const pole=Math.max(13,Math.min(32,ry*.78)),flag=pole*.62;
  c.beginPath();c.ellipse(x,y+1.5,flag*.40,2,0,0,Math.PI*2);
  c.fillStyle='#30231388';c.fill();
  c.beginPath();c.moveTo(x,y+1);c.lineTo(x,y-pole-1);
  c.strokeStyle='#49331d';c.lineWidth=2.8;c.stroke();
  c.beginPath();c.moveTo(x+.5,y-pole);c.lineTo(x+flag,y-pole*.77);
  c.lineTo(x+flag*.77,y-pole*.66);c.lineTo(x+flag*.91,y-pole*.54);
  c.lineTo(x+.5,y-pole*.61);c.closePath();
  c.fillStyle=cloth;c.fill();c.strokeStyle=edge;c.lineWidth=1;c.stroke();
  c.fillStyle='#fff0c9';c.beginPath();
  const mx=x+flag*.37,my=y-pole*.79;
  c.moveTo(mx,my-2.5);c.lineTo(mx+1.7,my);c.lineTo(mx,my+2.5);c.lineTo(mx-1.7,my);c.closePath();c.fill();
 }
 c.restore();
}

export function drawObjectiveMap(c,points,sx,sy){
 for(const point of points??[]){
  const x=point.x*sx,y=point.y*sy;
  c.beginPath();c.moveTo(x,y-3.2);c.lineTo(x+2.6,y);c.lineTo(x,y+3.2);c.lineTo(x-2.6,y);c.closePath();
  c.fillStyle=colors(point.challenger??point.owner).edge;c.fill();
  c.strokeStyle='#29291f';c.lineWidth=.8;c.stroke();
 }
}
