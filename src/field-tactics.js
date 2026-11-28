import {canUseCover} from './field-siege.js';
import {applyFieldWard} from './expedition-synergies.js';
import {receivesRally} from './field-command.js';
import {fieldGeometry,fieldSegmentAllowed,clampFieldPoint,moveFieldUnit} from './field-geometry.js';
// Deterministic local decisions, never persistent progression or economy.
export const FIELD_TACTICS=Object.freeze({decision:.2,neighbors:48,rescueHp:.28,rescueTime:4,rescueCooldown:12,formationTime:1,chargeTime:2,chargeCooldown:10,kiteTime:1.1,kiteCooldown:4,retreatTime:2,retreatCooldown:8});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const support=u=>[6,17,29].includes(u.type);
const rear=u=>u.side?1:-1;
const constrain=(b,p)=>clampFieldPoint(b,p,5);
const ESCAPE_DIRECTIONS=Array.from({length:16},(_,i)=>({x:Math.cos(i*Math.PI/8),y:Math.sin(i*Math.PI/8)}));
// Exact segment projection checks the entire route, including gaps between old samples.
function safeGoal(b,u,threats,length){
 if(!threats.length)return null;
 const g=fieldGeometry(b);let initialSq=Infinity;
 for(const t of threats){const dx=t.x-u.x,dy=t.y-u.y;initialSq=Math.min(initialSq,dx*dx+dy*dy)}
 const initial=Math.sqrt(initialSq),minimumSq=Math.max(0,initial-.01)**2;
 let best=null,score=initial;
 for(const direction of ESCAPE_DIRECTIONS){
  const x=clamp(u.x+direction.x*length,g.minX+5,g.maxX-5),y=clamp(u.y+direction.y*length,g.minY+5,g.maxY-5),dx=x-u.x,dy=y-u.y,lenSq=dx*dx+dy*dy;
  if(lenSq<64)continue;
  const p={x,y};if(!fieldSegmentAllowed(b,u,p))continue;
  let safe=true,endSq=Infinity;
  for(const t of threats){
   const tx=t.x-u.x,ty=t.y-u.y,projection=clamp((tx*dx+ty*dy)/lenSq,0,1),px=tx-projection*dx,py=ty-projection*dy;
   if(px*px+py*py<minimumSq){safe=false;break}
   const ex=t.x-x,ey=t.y-y;endSq=Math.min(endSq,ex*ex+ey*ey);
  }
  if(!safe)continue;
  const value=Math.sqrt(endSq)+.001*dx*rear(u);
  if(value>score+.01){best=p;score=value}
 }
 return best;
}
export function protectedBy(cover,from,to){
 if(!cover||cover.hp<=0||Math.abs(from.x-to.x)<1e-8)return false;
 const t=(cover.x-from.x)/(to.x-from.x);
 return t>0&&t<1&&Math.abs(from.y+(to.y-from.y)*t-cover.y)<=45&&distance(cover,to)<100;
}
function reset(u){u.tactic='advance';u.tacticalGoal=null;u.tacticalUntil=0;u.rescueId=null;u.rescuerId=null;u.chargeBurst=false}
function chargeMinimum(b,u){return u.side===0&&b.fieldGrowth?.synergies.has('charge')?2:3}
function grantRescueWard(b,u){
 if(u.side!==0||!b.fieldGrowth?.rescueWard||u.rescueWardUsed)return;
 u.rescueWardUsed=true;
 applyFieldWard(b,u,2.5);
}
function release(b,u){const v=b.byId?.get(u.rescueId??u.rescuerId);reset(u);if(v)reset(v)}
export function decideTactics(b){
 const nearby=(u,side=u.side)=>b.spatial.local(u,side,FIELD_TACTICS.neighbors);
 const threats=u=>{const near=nearby(u,1-u.side),t=b.byId.get(u.targetId);if(t?.hp>0&&!near.includes(t))near.push(t);return near};
 const readyGroups=new Map();for(const u of b.units)if(u.hp>0&&u.stagger<=0&&u.tactic==='form'&&u.tacticalGoal&&distance(u,u.tacticalGoal)<20)readyGroups.set(u.formationId,(readyGroups.get(u.formationId)||0)+1);
 const announcedCharges=new Set();
 b.tacticalCounts={form:0,charge:0,rescue:0,ambush:0,kite:0,retreat:0};
 for(const u of b.units){if(u.hp<=0)continue;
  if(u.rescueId!=null||u.rescuerId!=null){const v=b.byId.get(u.rescueId??u.rescuerId);if(!v||v.hp<=0||u.stagger>0||v.stagger>0||b.time>=u.tacticalUntil)release(b,u);else continue}
  if(u.tacticalUntil&&u.tacticalUntil<=b.time){
   if(u.tactic==='form'&&distance(u,u.tacticalGoal)<20&&(readyGroups.get(u.formationId)||0)>=chargeMinimum(b,u)){
    u.tactic='charge';u.tacticalUntil=b.time+(u.side===0&&b.fieldGrowth?.chargeDuration?2.5:FIELD_TACTICS.chargeTime);u.chargeReady=b.time+FIELD_TACTICS.chargeCooldown;u.tacticalGoal=null;u.chargeBurst=true;
    if(!announcedCharges.has(u.formationId)){
     announcedCharges.add(u.formationId);
     b.pushHighlight?.({kind:'charge',x:u.x,y:u.y,side:u.side,life:.65,duration:.65});
     b.pushAudio?.('charge',u.side?.65:1);
    }
   }else {if(u.tactic==='form')u.chargeReady=b.time+2;reset(u);}
  }
  if(!u.tacticalUntil)u.tactic=u.boost>0?'charge':'advance';
  if(u.tactic==='ambush'){const t=b.byId.get(u.targetId),c=b.covers.find(c=>c.id===u.tacticalCover);if(!t||!protectedBy(c,t,u.tacticalGoal))reset(u)}
 }
 // Each casualty is claimed once; no helper can also be another casualty.
 for(const u of b.units){if(u.hp<=0||u.hp/u.maxHp>=.28||u.rescuerId!=null||u.rescueId!=null||(u.rescueReady||0)>b.time||u.stagger>0)continue;const t=b.byId.get(u.targetId);if(!t||t.hp<=0||distance(u,t)>220)continue;
  const helper=nearby(u).find(v=>v.hp/v.maxHp>.6&&!v.ranged&&!support(v)&&v.stagger<=0&&v.rescueId==null&&v.rescuerId==null&&(v.rescueReady||0)<=b.time&&distance(v,u)<=80);
  const danger=threats(u);
  const shelter=b.covers.find(c=>c.preset&&canUseCover(c,u.side)&&distance(c,u)<155);
  const behind=shelter&&constrain(b,{x:shelter.x+rear(u)*32,y:shelter.y});
  const goal=behind&&protectedBy(shelter,t,behind)&&fieldSegmentAllowed(b,u,behind)&&
   danger.every(enemy=>distance(behind,enemy)>=distance(u,enemy))?behind:safeGoal(b,u,danger,95);
  if(!helper){if(u.tactic!=='retreat'&&(u.retreatReady||0)<=b.time&&goal){u.tactic='retreat';u.tacticalGoal=goal;u.tacticalUntil=b.time+2;u.retreatReady=b.time+8;grantRescueWard(b,u)}continue}if(!goal)continue;
  for(const v of [u,helper]){v.tacticalUntil=b.time+4;v.rescueReady=b.time+12;v.tacticalGoal=goal}
  u.rescuerId=helper.id;u.tactic='wounded';grantRescueWard(b,u);helper.rescueId=u.id;helper.tactic='rescue';helper.rescueAttached=false;
 }
 for(const u of b.units){if(u.hp<=0||u.stagger>0||u.rescuerId!=null||u.rescueId!=null)continue;const t=b.byId.get(u.targetId);if(!t||t.hp<=0)continue;const d=distance(u,t);
  if(u.tactic==='retreat')continue;
  if(u.ranged&&!support(u)&&u.ammo!==0){
   if(!t.ranged&&d<65&&(u.kiteReady||0)<=b.time){const goal=safeGoal(b,u,threats(u),45);if(goal){u.tactic='kite';u.tacticalUntil=b.time+1.1;u.kiteReady=b.time+(u.side===0&&b.fieldGrowth?.kite?3:FIELD_TACTICS.kiteCooldown);u.tacticalGoal=goal;continue}}
   if(['kite','ambush'].includes(u.tactic))continue;
   if(receivesRally(b,u)&&!u.rallyArrived)continue;
   const cover=b.covers.find(c=>c.hp>0&&(!c.preset||canUseCover(c,u.side))&&distance(c,u)<80&&protectedBy(c,t,{x:c.x+rear(u)*35,y:clamp(u.y,c.y-30,c.y+30)}));
   if(cover&&(u.coverReady||0)<=b.time){u.tactic='ambush';u.tacticalUntil=b.time+3;u.coverReady=b.time+6;u.tacticalCover=cover.id;u.tacticalGoal=constrain(b,{x:cover.x+rear(u)*35,y:clamp(u.y,cover.y-30,cover.y+30)})}
   continue;
  }
  if(u.tactic==='form'&&d<45){u.chargeReady=b.time+2;reset(u);continue}
  if(receivesRally(b,u)&&!u.rallyArrived)continue;
  if(u.ranged||support(u)||u.tactic!=='advance'||(u.chargeReady||0)>b.time||u.hp/u.maxHp<.4||d<65||d>260)continue;
  const group=[u,...nearby(u).filter(v=>!v.ranged&&!support(v)&&v.hp/v.maxHp>=.4&&v.stagger<=0&&v.tactic==='advance'&&(v.chargeReady||0)<=b.time&&v.rescueId==null&&v.rescuerId==null&&distance(v,u)<100)].slice(0,6);
  if(group.length<chargeMinimum(b,u))continue;
  const cx=group.reduce((a,v)=>a+v.x,0)/group.length,cy=group.reduce((a,v)=>a+v.y,0)/group.length;
  group.sort((a,b)=>(b.guard>0)-(a.guard>0)||a.id-b.id).forEach((v,i)=>{v.formationId=u.id;v.tactic='form';v.chargeReady=b.time+10;v.tacticalGoal=constrain(b,{x:cx+rear(v)*(i<3?-12:12),y:cy+(i%3-1)*24})});
  // Slow or dispersed members get enough real movement time, bounded to avoid indefinite waiting.
  const duration=clamp(Math.max(...group.map(v=>distance(v,v.tacticalGoal)/Math.max(1,v.speed)))+.25,1,2.5);
  for(const v of group)v.tacticalUntil=b.time+duration;

 }
 for(const u of b.units)if(u.hp>0&&Object.hasOwn(b.tacticalCounts,u.tactic))b.tacticalCounts[u.tactic]++;
}
// Shared geometry for tactical movement; same bridge corridor as normal movement.
const move=moveFieldUnit;
export function tacticalMove(b,u,dt){
 if(u.rescuerId!=null){const helper=b.byId.get(u.rescuerId);if(!helper||helper.hp<=0){release(b,u);return false}u.walking=false;return true}
 if(u.rescueId!=null){const casualty=b.byId.get(u.rescueId);if(!casualty||casualty.hp<=0||casualty.stagger>0||u.stagger>0){release(b,u);return false}
  if(!u.rescueAttached){move(b,u,casualty,dt,u.speed,12);if(distance(u,casualty)<=16)u.rescueAttached=true;return true}
  if(distance(u,casualty)>28){release(b,u);return false}
  const old={x:u.x,y:u.y};move(b,u,u.tacticalGoal,dt,Math.min(u.speed,casualty.speed)*.55);move(b,casualty,{x:casualty.x+u.x-old.x,y:casualty.y+u.y-old.y},dt,Math.min(u.speed,casualty.speed)*.55);
  if(distance(u,u.tacticalGoal)<8)release(b,u);return true;
 }
 if(['form','kite','ambush','retreat'].includes(u.tactic)&&u.tacticalGoal){const d=distance(u,u.tacticalGoal);if(u.tactic==='ambush'&&d<8)return false;move(b,u,u.tacticalGoal,dt,u.speed*(u.tactic==='retreat'?.8:1),4);return true}
 return false;
}
