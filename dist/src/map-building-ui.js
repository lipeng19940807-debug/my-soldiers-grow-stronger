const ink='#4a4031', parchment='#f2e5c6', navy='#365873', gold='#e7c887';
const factionColors={friendly:navy,enemy:'#a25743',neutral:'#826a47'};

function panel(c,x,y,width,height,fill){
 c.beginPath();c.moveTo(x+4,y);c.lineTo(x+width-4,y);
 c.lineTo(x+width,y+4);c.lineTo(x+width,y+height-4);
 c.lineTo(x+width-4,y+height);c.lineTo(x+4,y+height);
 c.lineTo(x,y+height-4);c.lineTo(x,y+4);c.closePath();
 c.fillStyle=fill;c.fill();c.lineWidth=1.7;c.strokeStyle=ink;c.stroke();
}

export function drawBuildingLabel(c,e,player,{state='',faction='neutral',offset=45}={}){
 c.save();c.font='bold 16px serif';
 const nameWidth=c.measureText(e.name).width;
 c.font='bold 13px serif';
 const detailWidth=state?c.measureText(state).width+12:0;
 const width=nameWidth+detailWidth+29,x=e.x-width/2;
 let y=e.y+offset;
 // Reserve the full soldier silhouette and its badge before placing a nearby label.
 if(Math.abs(e.x-player.x)<width/2+43&&y<player.y+59&&y+24>player.y-58)y=player.y+61;
 panel(c,x+1,y+2,width,24,'#51402755');panel(c,x,y,width,24,parchment);
 const accent=factionColors[faction]||factionColors.neutral;
 c.fillStyle=accent;c.beginPath();c.moveTo(x+6,y+2);c.lineTo(x+15,y+2);
 c.lineTo(x+15,y+15);c.lineTo(x+10.5,y+12);c.lineTo(x+6,y+15);c.closePath();c.fill();
 c.textAlign='left';c.textBaseline='middle';c.fillStyle=ink;c.font='bold 16px serif';
 c.fillText(e.name,x+20,y+13);
 if(state){
  const edge=x+24+nameWidth;
  c.fillStyle='#b9a382';c.fillRect(edge,y+6,1,12);
  c.font='bold 13px serif';c.fillStyle=accent;c.fillText(state,edge+5,y+13);
 }
 c.restore();
 return {x,y,width,height:24};
}

export function drawArmyRing(c,{x,y}){
 c.save();c.translate(x,y+8);c.scale(1,.52);
 const g=c.createRadialGradient(0,0,0,0,0,36);
 g.addColorStop(0,'#627e8b15');g.addColorStop(.75,'#95a89152');
 g.addColorStop(.87,'#f4e0a6ae');g.addColorStop(1,'#e6cd8a00');
 c.fillStyle=g;c.beginPath();c.arc(0,0,36,0,Math.PI*2);c.fill();c.restore();
}

export function drawArmyBadge(c,{x,y},count){
 c.save();c.translate(x,y+30);c.font='bold 15px serif';
 const value=String(count),width=Math.max(42,c.measureText(value).width+31),left=-width/2;
 panel(c,left,0,width,21,navy);
 c.beginPath();c.moveTo(left+2,3);c.lineTo(left+19,3);c.lineTo(left+18,14);
 c.quadraticCurveTo(left+16,18,left+10.5,20);c.quadraticCurveTo(left+4,17,left+3,14);c.closePath();
 c.fillStyle='#415e70';c.fill();c.lineWidth=1.5;c.strokeStyle=gold;c.stroke();
 c.fillStyle=gold;c.beginPath();c.moveTo(left+7,7);c.lineTo(left+15,7);
 c.lineTo(left+11,11);c.lineTo(left+7,15);c.closePath();c.fill();
 c.fillStyle='#fff0ca';c.textAlign='center';c.textBaseline='middle';
 c.fillText(value,left+20+(width-20)/2,11);c.restore();
}

export function drawIncomePulse(c,e,pulse,positions){
 if(!pulse||e.kind!=='camp')return;
 const elapsed=(performance.now()-pulse.started)/1800;
 if(elapsed<0||elapsed>=1)return;
 c.save();c.globalAlpha=Math.min(1,(1-elapsed)*3);c.textAlign='center';
 c.font='bold 16px serif';c.lineJoin='round';c.lineWidth=3;c.strokeStyle=ink;c.fillStyle='#ffeaab';
 for(const [key,amount,unit] of [['farm',pulse.food,'粮'],['shop',pulse.gold,'金']]){
  if(!amount)continue;
  const {x,y}=positions[key],text='+'+amount+' '+unit,top=y-34-20*elapsed;
  c.strokeText(text,x,top);c.fillText(text,x,top);
 }
 c.restore();
}

export function drawBuildingFocus(c,e,focus){
 if(!focus||focus.id!==e.id)return;
 const progress=focus.hover ? 0.2 : (performance.now()-focus.started)/1100;
 if(progress<0||progress>=1)return;
 c.save();c.globalAlpha=1-progress;c.strokeStyle='#ffe7a6';c.lineWidth=3;c.shadowColor='#e7cc86';c.shadowBlur=4;
 c.beginPath();c.ellipse(e.x,e.y+12,33+progress*13,15+progress*6,0,0,Math.PI*2);c.stroke();
 c.restore();
}
