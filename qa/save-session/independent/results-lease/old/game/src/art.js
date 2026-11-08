import {treeHas} from './tree-progression.js';
// Original canvas art, in the same muted ink-and-paper style as the title.
// Battle coordinates are world units (world: 1800 x 400), not CSS pixels.
const INK='#302c28', PAPER='#b6aa97', BLUE='#657fa9', RED='#a45f55';
function line(c,x1,y1,x2,y2){c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke()}
function rock(c,x,y,s=1){c.save();c.translate(x,y);c.scale(s,s);c.lineJoin='round';c.lineWidth=1.6;c.strokeStyle=INK;c.fillStyle='#a59b8b';c.beginPath();c.moveTo(-17,5);c.lineTo(-13,-3);c.lineTo(-6,-6);c.lineTo(0,-3);c.lineTo(5,-11);c.lineTo(13,-10);c.lineTo(20,4);c.closePath();c.fill();c.stroke();line(c,0,-3,3,5);line(c,-13,-3,-9,5);c.restore()}
function fence(c,x,y,s=1,broken=false){c.save();c.translate(x,y);c.scale(s,s);c.lineWidth=2;c.lineCap='round';c.lineJoin='round';c.strokeStyle=INK;c.fillStyle='#ab9a7f';for(let i=-2;i<=2;i++){if(broken&&i===1)continue;c.beginPath();c.moveTo(i*8-3,7);c.lineTo(i*8,-15);c.lineTo(i*8+4,-21);c.lineTo(i*8+5,-14);c.lineTo(i*8+3,7);c.closePath();c.fill();c.stroke()}line(c,-23,-7,23,-11);line(c,-23,2,23,-2);c.restore()}
function tent(c,x,y,side=0,scale=1,branch='none'){c.save();c.translate(x,y);c.scale(scale,scale);c.lineWidth=2.6;c.lineJoin='round';c.strokeStyle=INK;c.fillStyle=side?RED:BLUE;c.beginPath();c.moveTo(-45,20);c.lineTo(0,-48);c.lineTo(45,20);c.closePath();c.fill();c.stroke();c.fillStyle='#d1c1a8';c.beginPath();c.moveTo(-18,20);c.lineTo(0,-17);c.lineTo(18,20);c.closePath();c.fill();c.stroke();line(c,0,-47,0,-75);c.fillStyle=side?RED:BLUE;c.beginPath();c.moveTo(0,-73);c.lineTo(side?-30:30,-68);c.lineTo(0,-58);c.closePath();c.fill();c.stroke();line(c,-50,22,50,22);if(branch==='cultivation'||branch==='fusion'){c.fillStyle='#c8b9d1';c.beginPath();c.arc(0,-31,6,0,Math.PI*2);c.fill();c.stroke()}if(branch==='technology'||branch==='fusion'){line(c,-25,-4,-17,-4);line(c,17,-4,25,-4)}c.restore()}
/** Draw ground, two bases and cover. Caller should set transform to logical battle
 * scale and translate(-camera,0), then call drawUnit for each y-sorted unit.
 * camera/visible are in world units. Avoids allocations per decoration. */
export function drawBattlefield(c,{camera=0,visible=1800,battle}){
 c.save();c.fillStyle=PAPER;c.fillRect(camera,0,visible,400);c.strokeStyle='#998d7b';c.lineWidth=.7;
 // Stable paper scratches: world anchored, so they do not crawl as the camera moves.
 for(let i=0;i<125;i++){const x=(i*137+23)%1800,y=(i*83+19)%390;if(x<camera-30||x>camera+visible+30)continue;line(c,x,y,x+4+(i%5),y+(i%3)-1);if(i%7===0){c.beginPath();c.ellipse(x+13,y+7,9,2,0,0,Math.PI*2);c.stroke()}}
 for(let i=0;i<20;i++){const x=(i*193+100)%1800,y=35+(i*89)%330;if(x<camera-35||x>camera+visible+35)continue;if(i%3===0)rock(c,x,y,.38);else{c.strokeStyle='#948a7a';c.lineWidth=.8;line(c,x-4,y,x-1,y-4);line(c,x-1,y-4,x+1,y);line(c,x+1,y,x+5,y-3)}}
 tent(c,80,218,0,.82);tent(c,1720,218,1,.82);
 if(battle?.time===0&&treeHas(battle.profile,'B02')){c.save();c.fillStyle='#a45f5522';c.fillRect(1620,50,140,300);c.setLineDash([6,5]);c.strokeStyle='#a45f55';c.strokeRect(1620,50,140,300);c.setLineDash([]);c.font='bold 15px sans-serif';c.textAlign='center';c.fillStyle='#733d36';c.fillText('瞭望 · 敌援区',1690,37);c.restore()}
 if(battle?.covers)for(const cv of battle.covers){const alive=cv.hp>0;if(cv.x<camera-45||cv.x>camera+visible+45)continue;c.save();c.translate(cv.x,cv.y);c.rotate((cv.angle||0)+Math.PI/2);if(cv.material==='stone'){rock(c,-13,2,.78);if(alive)rock(c,14,-3,.9);else rock(c,15,4,.45)}else fence(c,0,0,1,!alive);c.restore();if(alive){c.fillStyle=INK;c.fillRect(cv.x-19,cv.y-30,38,4);c.fillStyle='#d9ccb0';c.fillRect(cv.x-18,cv.y-29,36*Math.max(0,cv.hp/cv.maxHp),2)}}
 c.restore();
}
/** Draw one combatant at u.x,u.y in the currently transformed world space.
 * Uses side, type, hp/maxHp and optional flash; mirrors red team automatically. */
export function drawUnit(c,u){
 c.save();c.translate(u.x,u.y);const facing=u.action&&Number.isFinite(u.action.toX)&&Math.abs(u.action.toX-u.x)>2?(u.action.toX<u.x?-1:1):(u.side?-1:1);c.scale(facing,1);if(u.flash>0)c.translate(-Math.min(4,u.flash*30),0);c.lineJoin='round';c.lineCap='round';c.strokeStyle=INK;c.lineWidth=2.1;
 c.fillStyle='rgba(48,44,40,.16)';c.beginPath();c.ellipse(0,13,13,3,0,0,Math.PI*2);c.fill();
 // Legs, body and oversized head evoke the tiny ink figures in the reference.
 line(c,-4,5,-9,12);line(c,4,5,9,12);c.fillStyle=u.healFlash?'#b8ddc1':u.flash?'#f7edcf':u.side?RED:BLUE;c.beginPath();c.moveTo(-7,-7);c.lineTo(6,-7);c.lineTo(9,6);c.lineTo(-8,6);c.closePath();c.fill();c.stroke();
 c.fillStyle='#dec7a8';c.beginPath();c.ellipse(0,-14,7.5,8,0,0,Math.PI*2);c.fill();c.stroke();c.fillStyle=INK;c.beginPath();c.moveTo(-8,-15);c.lineTo(-8,-21);c.lineTo(-3,-24);c.lineTo(6,-22);c.lineTo(8,-17);c.lineTo(3,-18);c.lineTo(-1,-16);c.closePath();c.fill();c.fillRect(3,-14,1.5,1.5);
 // One readable pose per real weapon. The action duration comes from the
 // simulation, so the wind-up, release and recovery track combat timing.
 const action=u.action;const progress=action?Math.min(1,Math.max(0,action.elapsed/action.duration)):0;
 const swing=action?Math.sin(progress*Math.PI):0;
 c.save();c.translate(4,-3);c.rotate(([0,8,9].includes(u.type)?-0.85:[1,12].includes(u.type)?-0.6:u.type===5?-0.65:u.type===7?-0.55:-0.2)*swing);
 line(c,0,0,12,-4);
 if(u.type>=14){drawTreeWeapon(c,u,progress,swing)}else if(u.type===0){ // A wooden club, not a blade.
  c.fillStyle='#8e7258';c.beginPath();c.moveTo(10,-6);c.lineTo(24,-17);c.quadraticCurveTo(30,-20,30,-13);c.lineTo(14,-2);c.closePath();c.fill();c.stroke();line(c,23,-15,26,-12);if(u.weaponTier){c.fillStyle=u.weaponTier===2?'#a9aaa0':'#766d61';c.fillRect(24,-16,5,5);c.strokeRect(24,-16,5,5)}
 }else if(u.type===1){ // Sling and the stone it launches.
  line(c,11,-5,18,-13);line(c,11,-5,19,0);c.fillStyle='#887e70';c.beginPath();c.arc(19,-13,3,0,Math.PI*2);c.fill();c.stroke()
 }else if(u.type===2){c.fillStyle='#b7a588';c.beginPath();c.moveTo(10,-8);c.lineTo(18,-6);c.lineTo(17,7);c.lineTo(12,10);c.lineTo(7,4);c.closePath();c.fill();c.stroke();line(c,13,-5,13,6)
 }else if(u.type===3){c.fillStyle='#c5bad3';c.beginPath();c.arc(17,-8,4+2*swing,0,Math.PI*2);c.fill();c.stroke();line(c,17,-15,17,-18)
 }else if(u.type===4){c.fillStyle='#6c6558';c.fillRect(10-3*swing,-8,17,4);c.strokeRect(10-3*swing,-8,17,4);line(c,17,-4,14,2);if(swing>.65){c.fillStyle='#f5cb7d';c.beginPath();c.arc(29,-6,3,0,Math.PI*2);c.fill()}
 }else if(u.type===5){line(c,11,-4,20,-9);c.fillStyle='#d3c7b4';c.beginPath();c.moveTo(19,-10);c.lineTo(27,-13);c.lineTo(22,-7);c.closePath();c.fill();c.stroke();line(c,-11,-6,-16,-10)
 }else if(u.type===6){c.fillStyle='#e1d3b8';c.fillRect(10,-13,10,10);c.strokeRect(10,-13,10,10);c.strokeStyle='#a45f55';line(c,15,-11,15,-5);line(c,12,-8,18,-8)
 }else if(u.type===8||u.type===9){
  line(c,9,-4,25,-17);c.fillStyle=u.weaponTier===2?'#a7a99f':'#777166';c.beginPath();
  if(u.type===8){c.moveTo(21,-14);c.lineTo(18,-23);c.lineTo(29,-29);c.lineTo(33,-17)}
  else{c.moveTo(20,-23);c.lineTo(34,-18);c.lineTo(31,-11);c.lineTo(18,-14)}
  c.closePath();c.fill();c.stroke();
 }else if(u.type===10||u.type===11){
  line(c,3,2,31,-10);c.fillStyle=u.weaponTier===2?'#bdbdaf':'#918475';c.beginPath();c.moveTo(29,-12);c.lineTo(38,-13);c.lineTo(31,-8);c.closePath();c.fill();c.stroke();
 }else if(u.type===12){
  c.beginPath();c.moveTo(12,-4);c.quadraticCurveTo(23,-8,23,-20);c.stroke();c.fillStyle='#a69a86';c.beginPath();c.arc(23,-21,3,0,Math.PI*2);c.fill();c.stroke();
 }else if(u.type===13){
  c.beginPath();c.moveTo(18,-24);c.quadraticCurveTo(32,-9,18,7);c.stroke();line(c,18,-24,16-6*swing,-8);line(c,16-6*swing,-8,18,7);line(c,15-6*swing,-8,31,-8);
 }else{c.fillStyle='#655d51';c.beginPath();c.arc(16,-8,6,0,Math.PI*2);c.fill();c.stroke();line(c,16,-14,19,-17)}
 c.restore();
 if(u.qiUntil>0&&u.qiUntil>(u.treeNow||0)){c.strokeStyle='#afcebc';c.lineWidth=1.6;c.globalAlpha=.7;c.beginPath();c.ellipse(0,-5,21,29,0,0,Math.PI*2);c.stroke();c.globalAlpha=1}c.restore();if(Number.isFinite(u.hp)&&u.maxHp>0){c.fillStyle=INK;c.fillRect(u.x-13,u.y-31,26,4);c.fillStyle=u.side?'#c7796e':'#89a3cf';c.fillRect(u.x-12,u.y-30,24*Math.max(0,Math.min(1,u.hp/u.maxHp)),2);
  if(u.guardMax>0){c.fillStyle='#75614a';c.fillRect(u.x-12,u.y-27,24,2);c.fillStyle='#debd79';c.fillRect(u.x-12,u.y-27,24*u.guard/u.guardMax,2)}
  if(u.type===11){c.fillStyle=INK;for(let i=0;i<u.ammo;i++)c.fillRect(u.x-9+i*5,u.y-27,3,2)}
 }
}
function drawTreeWeapon(c,u,progress,swing){
 const i=u.type-14;
 if([0,5].includes(i)){line(c,8,0,24,-22);c.fillStyle=i===0?'#a6a18a':'#747b6d';c.beginPath();if(i===0){c.moveTo(22,-16);c.lineTo(16,-27);c.lineTo(30,-32);c.lineTo(34,-21)}else{c.moveTo(17,-28);c.lineTo(34,-24);c.lineTo(31,-13);c.lineTo(15,-18)}c.closePath();c.fill();c.stroke()}
 else if(i===1){line(c,11,-5,24,-16);line(c,11,-5,26,1);c.fillStyle='#aaa28b';c.beginPath();c.arc(24,-16,4,0,7);c.fill();c.stroke()}
 else if([4,12].includes(i)){line(c,1,4,35,-12);c.fillStyle=i===12?'#bdc8c4':'#a4a691';c.beginPath();c.moveTo(31,-13);c.lineTo(43,-16);c.lineTo(35,-8);c.closePath();c.fill();c.stroke();if(i===12){c.fillStyle='#7f8e8b';c.fillRect(-9,-3,9,13);c.strokeRect(-9,-3,9,13)}}
 else if([2,9].includes(i)){c.fillStyle=i===9?'#a6a06d':'#739885';c.beginPath();c.moveTo(7,-14);c.lineTo(22,-11);c.lineTo(20,9);c.lineTo(14,15);c.lineTo(5,6);c.closePath();c.fill();c.stroke();c.strokeStyle=i===9?'#dec18a':'#bde0cd';line(c,13,-10,13,9);line(c,7,-3,20,-3)}
 else if([3,15].includes(i)){c.fillStyle=i===15?'#bdcdb5':'#b0b384';c.fillRect(9,-13,12,13);c.strokeRect(9,-13,12,13);c.strokeStyle='#426d55';line(c,15,-11,15,-2);line(c,11,-7,19,-7);if(i===15){c.strokeStyle='#b4d4c6';c.beginPath();c.arc(16,-7,12,0,Math.PI*2);c.stroke()}}
 else if(i===6){c.beginPath();c.moveTo(17,-24);c.quadraticCurveTo(31,-8,17,9);c.stroke();line(c,17,-24,13-5*swing,-8);line(c,13-5*swing,-8,17,9);line(c,12-5*swing,-8,33,-8)}
 else if(i===10){c.fillStyle='#84785d';c.fillRect(7,-10,22,5);c.strokeRect(7,-10,22,5);c.beginPath();c.moveTo(23,-23);c.quadraticCurveTo(14,-8,24,6);c.stroke();line(c,23,-23,26,-8);line(c,26,-8,24,6);line(c,12,-8,37,-8)}
 else if(i===11){c.fillStyle='#e3cd8d';c.rotate(-.3);c.fillRect(10,-20,10,18);c.strokeRect(10,-20,10,18);c.strokeStyle='#8b5d50';line(c,12,-16,18,-11);line(c,18,-11,12,-6)}
 else if(i===13){c.fillStyle='#797d6b';c.beginPath();c.ellipse(-6,10,22,9,0,0,7);c.fill();c.stroke();line(c,-20,14,-25,24);line(c,7,14,12,24);c.beginPath();c.moveTo(9,9);c.lineTo(13,-7);c.lineTo(22,-10);c.lineTo(25,0);c.lineTo(14,9);c.closePath();c.fill();c.stroke();line(c,0,-4,38,-14);c.fillStyle='#c4c5ad';c.beginPath();c.moveTo(35,-15);c.lineTo(44,-17);c.lineTo(38,-10);c.closePath();c.fill();c.stroke()}
 else {const fly=i===14; c.save();if(fly)c.translate(3,-12-Math.sin(progress*6)*3);c.fillStyle=i===8?'#b8a575':'#c0d1c3';c.beginPath();c.moveTo(10,-4);c.lineTo(27,-25);c.lineTo(30,-29);c.lineTo(30,-21);c.lineTo(16,-1);c.closePath();c.fill();c.stroke();line(c,10,-8,19,0);if(fly){c.strokeStyle='#9abfac';line(c,5,-11,0,-7)}c.restore()}
}
/** Paint physical projectiles and compact impacts; damage is resolved by the
 * engine at impact, not by this renderer. All particles are deterministic. */
export function drawCombatEffects(c,battle,camera=0,visible=1800){
 c.save();c.lineCap='round';c.lineJoin='round';
 for(const p of battle.projectiles||[]){if(p.x<camera-40||p.x>camera+visible+40)continue;const x=p.x,y=p.y-(p.z||0)-10;c.save();c.translate(x,y);c.strokeStyle=INK;c.lineWidth=1.4;
  if(p.kind==='throw'){c.fillStyle='#8f8576';c.rotate((p.progress||0)*5);c.beginPath();c.moveTo(-4,-2);c.lineTo(-2,-5);c.lineTo(3,-4);c.lineTo(5,0);c.lineTo(2,4);c.lineTo(-3,3);c.closePath();c.fill();c.stroke()}
  else if(p.kind==='bomb'){c.fillStyle='#4e4942';c.beginPath();c.arc(0,0,5,0,Math.PI*2);c.fill();c.stroke();line(c,1,-5,4,-8);c.fillStyle='#f0c581';c.fillRect(4,-9,2,2)}
  else if(p.kind==='arrow'||p.kind==='spear'){
   c.rotate(Math.atan2(p.toY-p.fromY,p.toX-p.fromX));line(c,-(p.kind==='spear'?13:8),0,7,0);line(c,3,-2,7,0);line(c,3,2,7,0)
  }
  else if(p.kind==='flyingSword'){c.rotate(Math.atan2(p.toY-p.fromY,p.toX-p.fromX));c.fillStyle='#d7e6da';c.beginPath();c.moveTo(-12,0);c.lineTo(8,-3);c.lineTo(14,0);c.lineTo(8,3);c.closePath();c.fill();c.stroke();c.strokeStyle='#a4c7b9';line(c,-15,0,-25,0)}
  else if(p.kind==='shot'){c.fillStyle='#e7c98c';c.beginPath();c.ellipse(0,0,3,1.6,0,0,Math.PI*2);c.fill();c.stroke()}
  else if(p.kind==='heal'){c.fillStyle='#c8e0c8';c.beginPath();c.arc(0,0,4,0,Math.PI*2);c.fill();c.stroke();c.strokeStyle='#527d69';line(c,-2,0,2,0);line(c,0,-2,0,2)}
  else {c.fillStyle='#c5bad3';c.beginPath();c.arc(0,0,4,0,Math.PI*2);c.fill();c.stroke();c.strokeStyle='#e8dbec';line(c,-7,-2,-11,-3)}c.restore()
 }
 const fieldLabels={brace:'架矛',stagger:'破势',swap:'换位',ration:'补给伤员',escort:'接应',recover:'拾回投矛',aegis:'护气',parry:'格挡反击',assist:'御气接应',reform:'回队列阵'};
 for(const event of battle.events||[]){
  const label=fieldLabels[event.kind];if(!label||event.x<camera-35||event.x>camera+visible+35)continue;
  c.save();c.globalAlpha=Math.min(1,event.life*2);c.font='bold 11px sans-serif';c.textAlign='center';c.lineWidth=3;
  c.strokeStyle=INK;c.strokeText(label,event.x,event.y-46);c.fillStyle='#f3e7c7';c.fillText(label,event.x,event.y-46);c.restore();
 }
 for(const e of battle.effects||[]){if(e.x<camera-50||e.x>camera+visible+50)continue;if(e.covered&&Number.isFinite(e.coverX)&&Number.isFinite(e.coverY)){c.save();c.strokeStyle=e.broken?'#b35349':'#7598c5';c.lineWidth=2;c.beginPath();c.arc(e.coverX,e.coverY-8,8+(1-e.life/(e.totalLife||.22))*8,0,Math.PI*2);c.stroke();c.restore()}const t=1-Math.max(0,e.life)/(e.totalLife||.22),x=e.x,y=e.y-11;c.save();c.translate(x,y);c.globalAlpha=Math.max(0,1-t);c.lineWidth=1.5;c.strokeStyle=e.kind==='heal'?'#6d9c80':e.kind==='blast'?'#a66a46':'#493b31';
  if(e.kind==='heal'){c.beginPath();c.arc(0,0,5+t*8,0,Math.PI*2);c.stroke();line(c,-3,-7-t*8,3,-7-t*8);line(c,0,-10-t*8,0,-4-t*8)}
  else if(e.kind==='miss'){line(c,-4,-4,4,4);line(c,4,-4,-4,4)}
  else {const radius=(e.kind==='blast'?7:3)+t*(e.kind==='blast'?18:7);c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.stroke();for(let i=0;i<4;i++){let a=i*Math.PI/2+.4;line(c,Math.cos(a)*(radius+2),Math.sin(a)*(radius+2),Math.cos(a)*(radius+6),Math.sin(a)*(radius+6))}}
 if(e.damage!==undefined||e.heal!==undefined||e.covered){c.font='bold 10px sans-serif';c.textAlign='center';c.lineWidth=3;c.strokeStyle='#302a26';const text=e.kind==='heal'?'+'+Math.round(e.heal||0):(e.covered?'挡 ':'')+'−'+Math.round(e.damage||0);c.strokeText(text,0,-18-t*14);c.fillStyle=e.kind==='heal'?'#cae9cc':e.covered?'#d9e5fb':'#fff0cb';c.fillText(text,0,-18-t*14)}
 c.restore()}
 c.restore();
}
/** Draw a camp into a 900 x 350 logical canvas. Caller sizes/scales canvas.
 * branch: none, cultivation, technology, or fusion. */
export function drawCamp(c,branch='none',{era='P',firepit=false}={}){
 c.save();c.fillStyle=PAPER;c.fillRect(0,0,900,350);c.strokeStyle='#9a8f7c';c.lineWidth=1;for(let i=0;i<70;i++){let x=(i*139+10)%900,y=55+(i*73)%265;line(c,x,y,x+7,y-1)}
 rock(c,95,290,1.1);rock(c,795,305,.8);fence(c,178,248,1.2);fence(c,722,248,1.2);tent(c,450,226,0,1.65,branch);
 // Campfire and small marching figures make the home scene feel inhabited.
 c.strokeStyle=INK;c.lineWidth=3;line(c,425,298,475,311);line(c,475,298,425,311);c.fillStyle='#bf8461';c.beginPath();c.moveTo(438,302);c.lineTo(446,280);c.lineTo(451,292);c.lineTo(458,277);c.lineTo(463,303);c.closePath();c.fill();c.stroke();
 if(firepit){
  for(let i=-2;i<=2;i++)rock(c,450+i*11,310,.25);
 }
 if(era==='S'||era==='N'){
  c.strokeStyle=INK;c.lineWidth=2.4;c.fillStyle='#a58e70';c.fillRect(580,239,60,9);c.strokeRect(580,239,60,9);line(c,590,249,585,267);line(c,629,249,636,267);
  if(era==='N'){line(c,589,233,623,222);line(c,603,229,623,233)}else rock(c,608,235,.44);
 }
 for(let i=0;i<5;i++)drawUnit(c,{x:235+i*35,y:285+(i%2)*12,side:0,type:i%3});
 if(branch==='technology'||branch==='fusion'){c.strokeStyle=INK;c.lineWidth=3;line(c,609,225,609,164);line(c,589,225,629,225);line(c,594,170,624,170);line(c,600,156,618,181)}
 if(branch==='cultivation'||branch==='fusion'){c.strokeStyle=INK;c.lineWidth=2;c.beginPath();c.arc(331,170,19,0,Math.PI*2);c.stroke();line(c,331,146,331,140);line(c,307,170,301,170);line(c,355,170,361,170)}
 c.restore();
}
