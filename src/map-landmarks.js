import {asset,sprite} from './expedition-assets.js';

function stamp(c,index,x,y,size){
 const sheet=asset('expedition/landmarks.webp');
 if(!sheet)return false;
 const w=sheet.naturalWidth/4,h=sheet.naturalHeight/2;
 c.drawImage(sheet,index%4*w,Math.floor(index/4)*h,w,h,x-size/2,y-size*.85,size,size);
 return true;
}

function beacon(c,e,time){
 const {x,y,occupied}=e;
 if(occupied){
  const halo=c.createRadialGradient(x,y,4,x,y,57);
  halo.addColorStop(0,'#eeb46370');halo.addColorStop(1,'#eeb46300');
  c.fillStyle=halo;c.fillRect(x-57,y-57,114,114);
 }
 const tower=asset(occupied?'expedition/desert-beacon.png':'expedition/desert-beacon-cold.webp');
 if(tower)c.drawImage(tower,52,22,135,123,x-48,y-65,96,88);
 if(!occupied)return;
 c.save();
 c.fillStyle='#ffd778';c.globalAlpha=.82;c.beginPath();
 c.ellipse(x+.6*Math.sin(time*8),y-52,2.2,3+Math.sin(time*7),.14,0,Math.PI*2);c.fill();
 for(let i=0;i<4;i++){
  const age=(time*.45+i/4)%1;
  c.globalAlpha=(1-age)*.37;
  c.fillStyle='#665746';c.beginPath();
  c.arc(x+age*12+1,y-55-age*22,2+age*4,0,Math.PI*2);c.fill();
 }
 c.restore();
}

export function drawMapLandmark(c,e,time,region){
 const {x,y,kind}=e;
 if(e.beaconRadius){beacon(c,e,time);return}
 if(kind==='camp'){sprite(c,3,x-54,y-69,108,108);return}
 if(kind==='event'){stamp(c,1,x,y+12+Math.sin(time*2)*2,52);return}
 if(kind==='exit'){
  c.save();c.translate(x,y);if(e.to==='valley'||region==='desert')c.scale(-1,1);
  stamp(c,2,0,16,64);
  if(e.unlocked!==false){
   c.translate(25+Math.sin(time*3)*2,-13);c.strokeStyle='#f3d697';c.lineWidth=2;
   c.beginPath();c.moveTo(-4,-4);c.lineTo(0,0);c.lineTo(-4,4);c.stroke();
  }
  c.restore();return;
 }
 if(kind==='outpost'){
  const hostile=!e.occupied&&asset('expedition/north-relay-hostile.webp');
  if(hostile)c.drawImage(hostile,x-52,y+27-104*.85,104,104);
  else stamp(c,0,x,y+27,104);
  return;
 }
 const friendly=e.cleared||e.completed;
 if(region==='valley'&&friendly){sprite(c,3,x-65,y-75,130,130);return}
 const frame=region==='north'?(friendly?5:4):region==='desert'?(friendly?7:6):3;
 if(!stamp(c,frame,x,y+33,e.boss?144:124))sprite(c,friendly?3:4,x-55,y-65,110,110);
}
