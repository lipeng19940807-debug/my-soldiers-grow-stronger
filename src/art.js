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
 if(battle?.covers)for(const cv of battle.covers){const alive=cv.hp>0;if(cv.x<camera-45||cv.x>camera+visible+45)continue;if(cv.owner==='player'){c.save();c.translate(cv.x,cv.y);c.rotate(cv.angle||0);fence(c,0,0,1,!alive);c.restore()}else if((Math.floor(cv.x/100)+Math.floor(cv.y/50))%2)fence(c,cv.x,cv.y,1,!alive);else rock(c,cv.x,cv.y,1);if(alive){c.fillStyle=INK;c.fillRect(cv.x-19,cv.y-30,38,4);c.fillStyle='#d9ccb0';c.fillRect(cv.x-18,cv.y-29,36*Math.max(0,cv.hp/cv.maxHp),2)}}
 c.restore();
}
/** Draw one combatant at u.x,u.y in the currently transformed world space.
 * Uses side, type, hp/maxHp and optional flash; mirrors red team automatically. */
export function drawUnit(c,u){
 c.save();c.translate(u.x,u.y);c.scale(u.side?-1:1,1);c.lineJoin='round';c.lineCap='round';c.strokeStyle=INK;c.lineWidth=2.1;
 c.fillStyle='rgba(48,44,40,.16)';c.beginPath();c.ellipse(0,13,13,3,0,0,Math.PI*2);c.fill();
 // Legs, body and oversized head evoke the tiny ink figures in the reference.
 line(c,-4,5,-9,12);line(c,4,5,9,12);c.fillStyle=u.flash?'#f7edcf':u.side?RED:BLUE;c.beginPath();c.moveTo(-7,-7);c.lineTo(6,-7);c.lineTo(9,6);c.lineTo(-8,6);c.closePath();c.fill();c.stroke();
 c.fillStyle='#dec7a8';c.beginPath();c.ellipse(0,-14,7.5,8,0,0,Math.PI*2);c.fill();c.stroke();c.fillStyle=INK;c.beginPath();c.moveTo(-8,-15);c.lineTo(-8,-21);c.lineTo(-3,-24);c.lineTo(6,-22);c.lineTo(8,-17);c.lineTo(3,-18);c.lineTo(-1,-16);c.closePath();c.fill();c.fillRect(3,-14,1.5,1.5);
 // Distinguishable silhouettes: sword, bow, shield, orb, firearm, scout, medic, bomber.
 if(u.type===0){line(c,4,-2,14,-8);c.fillStyle='#d7cdbb';c.beginPath();c.moveTo(13,-9);c.lineTo(26,-16);c.lineTo(23,-10);c.lineTo(15,-6);c.closePath();c.fill();c.stroke()}
 else if(u.type===1){line(c,3,-2,13,-11);line(c,13,-11,22,-18);line(c,13,-11,19,-3);c.beginPath();c.arc(22,-18,3,0,Math.PI*2);c.fillStyle='#968979';c.fill();c.stroke()}
 else if(u.type===2){line(c,3,-2,18,-8);c.fillStyle='#b7a588';c.beginPath();c.moveTo(10,-6);c.lineTo(18,-4);c.lineTo(17,8);c.lineTo(12,11);c.lineTo(8,5);c.closePath();c.fill();c.stroke();line(c,13,-3,13,7)}
 else if(u.type===3){line(c,3,-2,18,-9);c.fillStyle='#c5bad3';c.beginPath();c.arc(21,-11,4,0,Math.PI*2);c.fill();c.stroke();line(c,21,-18,21,-20)}
 else if(u.type===4){line(c,3,-2,17,-7);c.fillStyle='#6c6558';c.fillRect(15,-10,17,4);c.strokeRect(15,-10,17,4);line(c,22,-6,19,0)}
 else if(u.type===5){line(c,3,-2,15,-8);line(c,15,-8,23,-12);line(c,-6,-5,-14,-10);c.fillStyle='#d3c7b4';c.beginPath();c.moveTo(21,-13);c.lineTo(28,-15);c.lineTo(23,-10);c.closePath();c.fill();c.stroke()}
 else if(u.type===6){line(c,3,-2,16,-8);c.fillStyle='#e1d3b8';c.fillRect(14,-15,10,10);c.strokeRect(14,-15,10,10);c.strokeStyle='#a45f55';line(c,19,-13,19,-7);line(c,16,-10,22,-10)}
 else{line(c,3,-2,15,-8);c.fillStyle='#655d51';c.beginPath();c.arc(20,-11,6,0,Math.PI*2);c.fill();c.stroke();line(c,20,-17,23,-20)}
 c.restore();if(Number.isFinite(u.hp)&&u.maxHp>0){c.fillStyle=INK;c.fillRect(u.x-13,u.y-31,26,4);c.fillStyle=u.side?'#c7796e':'#89a3cf';c.fillRect(u.x-12,u.y-30,24*Math.max(0,Math.min(1,u.hp/u.maxHp)),2)}
}
/** Draw a camp into a 900 x 350 logical canvas. Caller sizes/scales canvas.
 * branch: none, cultivation, technology, or fusion. */
export function drawCamp(c,branch='none'){
 c.save();c.fillStyle=PAPER;c.fillRect(0,0,900,350);c.strokeStyle='#9a8f7c';c.lineWidth=1;for(let i=0;i<70;i++){let x=(i*139+10)%900,y=55+(i*73)%265;line(c,x,y,x+7,y-1)}
 rock(c,95,290,1.1);rock(c,795,305,.8);fence(c,178,248,1.2);fence(c,722,248,1.2);tent(c,450,226,0,1.65,branch);
 // Campfire and small marching figures make the home scene feel inhabited.
 c.strokeStyle=INK;c.lineWidth=3;line(c,425,298,475,311);line(c,475,298,425,311);c.fillStyle='#bf8461';c.beginPath();c.moveTo(438,302);c.lineTo(446,280);c.lineTo(451,292);c.lineTo(458,277);c.lineTo(463,303);c.closePath();c.fill();c.stroke();
 for(let i=0;i<5;i++)drawUnit(c,{x:235+i*35,y:285+(i%2)*12,side:0,type:i%3});
 if(branch==='technology'||branch==='fusion'){c.strokeStyle=INK;c.lineWidth=3;line(c,609,225,609,164);line(c,589,225,629,225);line(c,594,170,624,170);line(c,600,156,618,181)}
 if(branch==='cultivation'||branch==='fusion'){c.strokeStyle=INK;c.lineWidth=2;c.beginPath();c.arc(331,170,19,0,Math.PI*2);c.stroke();line(c,331,146,331,140);line(c,307,170,301,170);line(c,355,170,361,170)}
 c.restore();
}
