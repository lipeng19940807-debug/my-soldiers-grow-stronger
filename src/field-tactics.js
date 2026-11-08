// Deterministic local decisions, never persistent progression or economy.
export const FIELD_TACTICS=Object.freeze({decision:.2,neighbors:48,rescueHp:.28,rescueTime:4,rescueCooldown:12,formationTime:1,chargeTime:2,chargeCooldown:10,kiteTime:1.1,kiteCooldown:4});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const support=u=>[6,17,29].includes(u.type);
const rear=u=>u.side?1:-1;
export function protectedBy(cover,from,to){
 if(!cover||cover.hp<=0||Math.abs(from.x-to.x)<1e-8)return false;
 const t=(cover.x-from.x)/(to.x-from.x);
 return t>0&&t<1&&Math.abs(from.y+(to.y-from.y)*t-cover.y)<=45&&distance(cover,to)<100;
}
function reset(u){u.tactic='advance';u.tacticalGoal=null;u.tacticalUntil=0;u.rescueId=null;u.rescuerId=null}
function release(b,u){const v=b.byId?.get(u.rescueId??u.rescuerId);reset(u);if(v)reset(v)}
export function decideTactics(b){
 const bins=new Map();
 for(const u of b.units){if(u.hp<=0)continue;const k=`${u.side}:${u.x/96|0}:${u.y/96|0}`;if(!bins.has(k))bins.set(k,[]);bins.get(k).push(u)}
 const nearby=u=>{const result=[],x=u.x/96|0,y=u.y/96|0;for(const [dx,dy]of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){for(const v of bins.get(`${u.side}:${x+dx}:${y+dy}`)||[]){if(v!==u)result.push(v);if(result.length>=FIELD_TACTICS.neighbors)return result}}return result};
 const readyGroups=new Map();for(const u of b.units)if(u.hp>0&&u.tactic==='form'&&u.tacticalGoal&&distance(u,u.tacticalGoal)<20)readyGroups.set(u.formationId,(readyGroups.get(u.formationId)||0)+1);
 b.tacticalCounts={form:0,charge:0,rescue:0,ambush:0,kite:0};
 for(const u of b.units){if(u.hp<=0)continue;
  if(u.rescueId!=null||u.rescuerId!=null){const v=b.byId.get(u.rescueId??u.rescuerId);if(!v||v.hp<=0||u.stagger>0||v.stagger>0||b.time>=u.tacticalUntil)release(b,u);else continue}
  if(u.tacticalUntil&&u.tacticalUntil<=b.time){
   if(u.tactic==='form'&&distance(u,u.tacticalGoal)<20&&(readyGroups.get(u.formationId)||0)>=3){u.tactic='charge';u.tacticalUntil=b.time+2;u.tacticalGoal=null}else reset(u);
  }
  if(!u.tacticalUntil)u.tactic=u.boost>0?'charge':'advance';
  if(u.tactic==='ambush'){const t=b.byId.get(u.targetId),c=b.covers.find(c=>c.id===u.tacticalCover);if(!t||!protectedBy(c,t,u.tacticalGoal))reset(u)}
 }
 // Each casualty is claimed once; no helper can also be another casualty.
 for(const u of b.units){if(u.hp<=0||u.hp/u.maxHp>=.28||u.rescuerId!=null||u.rescueId!=null||(u.rescueReady||0)>b.time||u.stagger>0)continue;const t=b.byId.get(u.targetId);if(!t||t.hp<=0||distance(u,t)>220)continue;
  const helper=nearby(u).find(v=>v.hp/v.maxHp>.6&&!v.ranged&&!support(v)&&v.stagger<=0&&v.rescueId==null&&v.rescuerId==null&&(v.rescueReady||0)<=b.time&&distance(v,u)<=80);
  if(!helper)continue;const goal={x:clamp(u.x+rear(u)*95,45,1555),y:clamp(u.y,55,845)};
  for(const v of [u,helper]){v.tacticalUntil=b.time+4;v.rescueReady=b.time+12;v.tacticalGoal=goal}
  u.rescuerId=helper.id;u.tactic='wounded';helper.rescueId=u.id;helper.tactic='rescue';helper.rescueAttached=false;
 }
 for(const u of b.units){if(u.hp<=0||u.stagger>0||u.rescuerId!=null||u.rescueId!=null)continue;const t=b.byId.get(u.targetId);if(!t||t.hp<=0)continue;const d=distance(u,t);
  if(u.ranged&&!support(u)&&u.ammo!==0){
   if(!t.ranged&&d<65&&(u.kiteReady||0)<=b.time){u.tactic='kite';u.tacticalUntil=b.time+1.1;u.kiteReady=b.time+4;u.tacticalGoal={x:clamp(u.x+rear(u)*45,45,1555),y:u.y};continue}
   if(['kite','ambush'].includes(u.tactic))continue;
   const cover=b.covers.find(c=>c.hp>0&&distance(c,u)<80&&protectedBy(c,t,{x:c.x+rear(u)*35,y:clamp(u.y,c.y-30,c.y+30)}));
   if(cover&&(u.coverReady||0)<=b.time){u.tactic='ambush';u.tacticalUntil=b.time+3;u.coverReady=b.time+6;u.tacticalCover=cover.id;u.tacticalGoal={x:cover.x+rear(u)*35,y:clamp(u.y,cover.y-30,cover.y+30)}}
   continue;
  }
  if(u.tactic==='form'&&d<45){reset(u);continue}
  if(u.ranged||support(u)||u.tactic!=='advance'||(u.chargeReady||0)>b.time||u.hp/u.maxHp<.4||d<65||d>260)continue;
  const group=[u,...nearby(u).filter(v=>!v.ranged&&!support(v)&&v.hp/v.maxHp>=.4&&v.tactic==='advance'&&(v.chargeReady||0)<=b.time&&v.rescueId==null&&v.rescuerId==null&&distance(v,u)<100)].slice(0,6);
  if(group.length<3)continue;
  const cx=group.reduce((a,v)=>a+v.x,0)/group.length,cy=group.reduce((a,v)=>a+v.y,0)/group.length;
  group.sort((a,b)=>(b.guard>0)-(a.guard>0)||a.id-b.id).forEach((v,i)=>{v.formationId=u.id;v.tactic='form';v.chargeReady=b.time+10;v.tacticalUntil=b.time+1;v.tacticalGoal={x:clamp(cx+rear(v)*(i<3?-12:12),45,1555),y:clamp(cy+(i%3-1)*24,55,845)}});
 }
 for(const u of b.units)if(u.hp>0&&Object.hasOwn(b.tacticalCounts,u.tactic))b.tacticalCounts[u.tactic]++;
}
// Shared geometry for tactical movement; same bridge corridor as normal movement.
function move(b,u,goal,dt,speed,arrival=0){let g=goal;
 if(b.terrain==='bridge'&&((u.x<770&&g.x>800)||(u.x>830&&g.x<800))&&(u.y<360||u.y>540))g={x:u.x<800?745:855,y:450+(u.id%7-3)*14};
 const dx=g.x-u.x,dy=g.y-u.y,d=Math.hypot(dx,dy),step=Math.min(speed*dt,Math.max(0,d-arrival));u.walking=step>0;if(!d)return;u.x=clamp(u.x+dx/d*step,40,1560);u.y=clamp(u.y+dy/d*step,50,850);if(b.terrain==='bridge'&&u.x>770&&u.x<830)u.y=clamp(u.y,355,545);
}
export function tacticalMove(b,u,dt){
 if(u.rescuerId!=null){const helper=b.byId.get(u.rescuerId);if(!helper||helper.hp<=0){release(b,u);return false}u.walking=false;return true}
 if(u.rescueId!=null){const casualty=b.byId.get(u.rescueId);if(!casualty||casualty.hp<=0||casualty.stagger>0||u.stagger>0){release(b,u);return false}
  if(!u.rescueAttached){move(b,u,casualty,dt,u.speed,12);if(distance(u,casualty)<=16)u.rescueAttached=true;return true}
  if(distance(u,casualty)>28){release(b,u);return false}
  const old={x:u.x,y:u.y};move(b,u,u.tacticalGoal,dt,Math.min(u.speed,casualty.speed)*.55);casualty.x=clamp(casualty.x+u.x-old.x,40,1560);casualty.y=clamp(casualty.y+u.y-old.y,50,850);if(b.terrain==='bridge'&&casualty.x>770&&casualty.x<830)casualty.y=clamp(casualty.y,355,545);casualty.walking=u.walking;
  if(distance(u,u.tacticalGoal)<8)release(b,u);return true;
 }
 if(['form','kite','ambush'].includes(u.tactic)&&u.tacticalGoal){const d=distance(u,u.tacticalGoal);if(u.tactic==='ambush'&&d<8)return false;move(b,u,u.tacticalGoal,dt,u.speed,4);return true}
 return false;
}
