// Separate bounded presentation queue cannot steal projectile/attack effect slots.
export const DAMAGE_NUMBER_CAP=64;
export function recordDamage(battle,target,amount,options={}){
 if(!(amount>0)||!Number.isFinite(amount))return;
 const list=battle.damageNumbers;
 const critical=Boolean(options.critical);
 const recent=list.find(e=>e.id===target.id&&e.life>.65);
 if(recent){
  recent.amount+=amount;
  if(critical)recent.critical=true;
  return;
 }
 if(list.length>=DAMAGE_NUMBER_CAP)list.shift();
 list.push({id:target.id,x:target.x,y:target.y,side:target.side,amount,critical,life:critical?1.05:.9,duration:critical?1.05:.9});
}
export const damageLabel=(amount,critical=false)=>'−'+(amount>=100?Math.round(amount):amount<.1?Number(amount.toPrecision(2)):Number(amount.toFixed(1)))+(critical?'!':'');
export function drawDamageNumbers(c,numbers,p,base,zoom){
 let count=0;
 const occupied=[];
 c.save();
 c.textAlign='center';
 c.textBaseline='bottom';
 c.lineJoin='round';
 // Prioritize critical/high-impact numbers so they stay legible in dense fights.
 const ordered=[...numbers.filter(e=>!e.critical),...numbers.filter(e=>e.critical)];
 for(let i=ordered.length-1;i>=0&&count<24;i--){
  const e=ordered[i];
  const age=Math.max(0,e.duration-e.life);
  const pop=e.critical&&age<.14?1+Math.sin(age/.14*Math.PI)*.32:1;
  const fontSize=Math.round((zoom>=2?15:12)*(e.critical?1.28:1)*pop);
  const x=p.ox+e.x*p.scaleX;
  const y=p.oy+e.y*p.scaleY-(e.critical?18:12)-age*(e.critical?30:24);
  if(x<base.ox+15||x>base.ox+(base.fieldWidth||1600)*base.scaleX-15||y<base.oy+16||y>base.oy+(base.fieldHeight||900)*base.scaleY)continue;
  const text=damageLabel(e.amount,e.critical);
  const width=text.length*(fontSize*.64)+8;
  const box={left:x-width/2,right:x+width/2,top:y-fontSize-4,bottom:y+3};
  if(occupied.some(b=>box.left<b.right&&box.right>b.left&&box.top<b.bottom&&box.bottom>b.top))continue;
  occupied.push(box);
  count++;
  c.font=`${e.critical?'900':'700'} ${fontSize}px system-ui`;
  c.lineWidth=e.critical?3.6:3;
  c.globalAlpha=Math.min(1,e.life/.22);
  c.strokeStyle=e.critical?'#2d1810':'#493628';
  c.fillStyle=e.critical?(e.side?'#ffe066':'#ff7d5c'):(e.side?'#fff0bf':'#ffd7c2');
  c.strokeText(text,x,y);
  c.fillText(text,x,y);
 }
 c.restore();
}
