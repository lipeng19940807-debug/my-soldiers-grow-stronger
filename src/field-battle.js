import {fieldGeometry,moveFieldUnit,enforceFieldBounds,DEFAULT_FIELD} from './field-geometry.js';
import {recordDamage} from './field-damage.js';
import {decideTactics,tacticalMove,protectedBy} from './field-tactics.js';
import {attackVisual} from './field-attack-visuals.js';
import {UNITS,rank} from './game.js';
import {spiritHealingAmount} from './field-healing.js';
import {treeStats,treeGuard,treeDamage,treeTick,treeHealingTarget,treeHealAmount,treeAfterHeal} from './tree-battle.js';
import {civilizationStats,civilizationLearned} from './civilization-battle.js';
import {treeHas} from './tree-progression.js';
export const expeditionCommanderBonus=p=>Math.min(79,Math.max(0,rank(p)-1))*.025;
export const FIELD=DEFAULT_FIELD;
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const TARGET_CELLS=Array.from({length:49},(_,i)=>({dx:i%7-3,dy:Math.floor(i/7)-3})).sort((a,b)=>a.dx*a.dx+a.dy*a.dy-b.dx*b.dx-b.dy*b.dy);
// Describe only effects supported by this finite-army battlefield.
export function fieldAbility(type){
 const role=UNITS[type]?.treeRole;
 const roles={axe:'每两次命中造成短暂硬直',sling:'远程持续压制',qiGuard:'鼓舞时触发短时护气',herbalist:'在掩体附近治疗受伤友军',spear:'架矛减轻冲锋伤害',hammer:'重击敌方木掩体',bow:'快速远程射击',qiSword:'短冲支援附近受伤友军',bronzeSword:'格挡近战并加速反击',bronzeShield:'与低护盾友军换位',crossbow:'削减护盾并对护盾目标增伤',talisman:'为掩体附近的队友施加护气',ironSpear:'架枪抵挡冲锋并造成硬直',cavalry:'鼓舞期间冲锋增伤',flyingSword:'飞剑无视低掩体',spiritMedic:'治疗附近单个友军并施加护气；同一目标2秒内连续受疗递减，最低25%' };
 return roles[role]||['近战突击','远程投石','护盾吸收部分远程伤害，耐久可耗尽','灵力穿透一半掩体减伤','高速远程连射','对远程兵伤害提高 35%','优先治疗附近受伤友军','攻击溅射附近敌军','每两次命中造成短暂硬直','重击敌方木掩体','架矛减轻冲锋伤害','携带 4 支投矛，用尽后近战','远程持续压制','快速远程射击'][type]||'按兵种基础属性作战';
}
export class FieldBattle {
 constructor({player=[],enemy=[],initialCap=500,playerCap,enemyCap,terrain='plain',seed=1,profile=null,width=1600,height=900}={}){
  const geometry=fieldGeometry({width,height});this.width=geometry.width;this.height=geometry.height;this.seed=seed>>>0;this.terrain=terrain;this.initialCap=limit(Math.floor(initialCap)||200,1,500);this.phase='deploy';this.result=null;this.time=0;this.units=[];this.effects=[];this.damageNumbers=[];this.covers=[];this.reserves=[[],[]];this.dead=[0,0];this.original=[[],[]];this.initial=[0,0];this.rally=null;this.cooldowns={rally:0,heal:0};this.nextId=1;this.aiClock=0;this.reinforceClock=0;this.lastDamage=0;this.profile=profile||{};this.research=civilizationLearned(this.profile);this.unitDefinitions=UNITS;
  // Explicit side limits override the legacy shared cap; neither side borrows the other's limit.
  this.playerCap=playerCap==null?this.initialCap:limit(Math.floor(playerCap)||1,1,500);
  this.enemyCap=enemyCap==null?this.initialCap:limit(Math.floor(enemyCap)||1,1,500);
  for(const [side,rows]of [player,enemy].entries()){
   let total=0;
   for(const row of rows){if(!Number.isInteger(row.type)||!UNITS[row.type])continue;const count=limit(Math.floor(row.count)||0,0,1000-total),level=limit(Math.floor(row.level)||1,1,80);this.original[side].push({type:row.type,count,level,merc:Math.min(count,row.merc||0)});for(let i=0;i<count;i++)this.reserves[side].push({type:row.type,level,skill:row.skill||0,merc:i<(row.merc||0)});total+=count;if(total>=1000)break}
   this.initial[side]=total;
   for(let i=this.reserves[side].length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.reserves[side][i],this.reserves[side][j]]=[this.reserves[side][j],this.reserves[side][i]]}
   this.fill(side);
  }
 }
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 fill(side){
  const cap=side?this.enemyCap:this.playerCap;
  let n=this.units.filter(u=>u.side===side&&u.hp>0).length;
  while(n<cap&&this.reserves[side].length){
   const row=this.reserves[side].shift(),base=UNITS[row.type],nodes=side?new Set():this.research;
   const c=side?base:treeStats(this.profile,base,civilizationStats(base,row.type,nodes));
   const upgradeIndex=base.upgrade??(row.type<3?row.type:row.type===3||row.type===6?1:row.type===4||row.type===7?2:0);
   const legacy=side?1:1+(this.profile.upgrades?.[upgradeIndex]||0)*.14+expeditionCommanderBonus(this.profile);
   const scale=(1+(row.level-1)*.09)*legacy,slot=n++,rows=Math.min(22,Math.max(6,Math.ceil(Math.sqrt(Math.min(cap,this.initial[side]))))),col=Math.floor(slot/rows),r=slot%rows,spacing=Math.min(2.4,Math.max(1,Math.sqrt(100/Math.max(1,Math.min(cap,this.initial[side])))));
   const guard=row.type===2?100*(nodes.has('P06')?1.12:1)+(nodes.has('S15')?18:0):treeGuard(base,side?{}:this.profile);
   this.units.push({id:this.nextId++,...row,side,x:side?this.width-170-col*16*spacing:170+col*16*spacing,y:this.height/2+(r-(rows-1)/2)*28*spacing,hp:c.hp*scale,maxHp:c.hp*scale,atk:c.atk*scale*(1+(row.skill||0)*.05),range:c.range>60?Math.min(240,c.range*.7):Math.max(19,c.range*.58),speed:Math.max(35,c.speed*.58),rate:c.rate,clock:this.random()*.7,targetId:null,flash:0,boost:0,kind:c.range>60?'ranged':guard>0?'shield':'melee',guard,guardMax:guard,ammo:row.type===11?4:null,stagger:0,walking:false,tactic:'advance',ranged:c.range>60});
  }
 }
 event(kind,u){if(this.effects.length<75)this.effects.push({kind,x:u.x,y:u.y,life:.4})}
 hit(u,t,multiplier=1){
  if(!t||t.hp<=0)return;
  let damage=u.atk*multiplier*(u.boost>0?1.3:1);
  if(u.type===5&&t.ranged)damage*=1.35;
  if(u.ranged&&t.guard>0){const absorb=Math.min(t.guard,damage*.25);t.guard-=absorb;damage-=absorb}
  if(u.ranged&&this.terrain==='forest'&&t.y<this.height/3)damage*=.65;
  const cover=u.ranged&&UNITS[u.type].treeRole!=='flyingSword'&&this.covers.find(c=>protectedBy(c,u,t));
  if(cover){const absorb=Math.min(cover.hp,damage*(u.type===3?.225:.45));cover.hp-=absorb;damage-=absorb}
  if([8,14].includes(u.type)&&!UNITS[u.type].treeRole){t.poise=(t.poise||0)+5;if(t.poise>=10){t.stagger=.35;t.poise=0}}
  if(t.type===10&&!t.walking&&u.tactic==='charge')damage*=.8;
  damage=treeDamage(this,u,t,damage);const hpBefore=t.hp;t.hp-=damage;recordDamage(this,t,Math.max(0,hpBefore-Math.max(0,t.hp)));t.flash=.1;t.lastThreat=this.time;this.lastDamage=this.time;
 }
 support(u){
  if(u.clock>0)return false;
  let ally=treeHealingTarget(this,u);
  if(u.type===6)ally=this.units.filter(v=>v!==u&&v.side===u.side&&v.hp>0&&v.maxHp-v.hp>=8&&dist(v,u)<190).sort((a,b)=>(b.maxHp-b.hp)-(a.maxHp-a.hp))[0];
  if(!ally)return false;
  const amount=u.type===6?25*(u.maxHp/UNITS[6].hp):treeHealAmount(this,u)*(u.maxHp/UNITS[u.type].hp);
  const received=u.type===29?spiritHealingAmount(ally,this.time,amount):amount;
  ally.hp=Math.min(ally.maxHp,ally.hp+received);treeAfterHeal(this,u,ally);this.event('heal',ally);u.clock=u.rate;u.walking=false;return true;
 }

 start(){if(this.phase!=='deploy')return false;this.phase='battle';this.checkResult();return true}
 skillCooldown(kind){return kind==='heal'?(treeHas(this.profile,'B04')?24:28):22}
 coverMaterial(){return this.research.has('S17')||treeHas(this.profile,'B06')?'stone':'wood'}
 deployCover(x,y){if(this.phase!=='deploy'||this.covers.length>=3||!Number.isFinite(x)||!Number.isFinite(y)||x<240||x>this.width*.36875||y<80||y>this.height-80||this.covers.some(c=>Math.hypot(x-c.x,y-c.y)<130))return false;const stone=this.coverMaterial()==='stone',hp=stone?336:260;this.covers.push({x,y,hp,maxHp:hp,material:stone?'stone':'wood',id:this.covers.length,owner:0});return true}
 removeCover(){if(this.phase!=='deploy')return false;return !!this.covers.pop()}
 setRally(x,y){if(this.phase!=='battle'||!Number.isFinite(x)||!Number.isFinite(y))return false;this.rally={x:limit(x,100,this.width-100),y:limit(y,60,this.height-60),issued:this.time};enforceFieldBounds(this,this.rally);for(const u of this.units)if(!u.side)u.rallyArrived=false;return true}
 useSkill(kind){if(this.phase!=='battle'||!Object.hasOwn(this.cooldowns,kind)||this.cooldowns[kind]>0)return false;this.cooldowns[kind]=this.skillCooldown(kind);for(const u of this.units)if(!u.side&&u.hp>0){if(kind==='heal')u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.22);else u.boost=7}this.effects.push({kind,x:240,y:this.height/2,life:1});return true}
 retreat(){if(this.result)return false;this.result='retreat';this.phase='result';return true}
 checkResult(){const alive=[0,0];for(const u of this.units)if(u.hp>0)alive[u.side]++;if(alive[0]+this.reserves[0].length===0)this.result='lose';else if(alive[1]+this.reserves[1].length===0)this.result='win';else if(this.time>=240||this.time-this.lastDamage>55&&this.time>70)this.result='retreat';if(this.result)this.phase='result'}
 updateTargets(){
  const bins=[new Map(),new Map()];const centers=[{x:0,y:0,n:0},{x:0,y:0,n:0}],bounds=[{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity},{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity}];
  for(const u of this.units){if(u.hp<=0)continue;const k=`${u.x/96|0}:${u.y/96|0}`;const a=bins[u.side].get(k)||[];a.push(u);bins[u.side].set(k,a);centers[u.side].x+=u.x;centers[u.side].y+=u.y;centers[u.side].n++;const box=bounds[u.side];box.minX=Math.min(box.minX,u.x);box.maxX=Math.max(box.maxX,u.x);box.minY=Math.min(box.minY,u.y);box.maxY=Math.max(box.maxY,u.y)}
  for(const c of centers)if(c.n){c.x/=c.n;c.y/=c.n}
  this.centers=centers;this.byId=new Map(this.units.map(u=>[u.id,u]));
  for(const u of this.units){if(u.hp<=0)continue;const existing=this.byId.get(u.targetId);if(existing?.hp>0&&(existing.x-u.x)**2+(existing.y-u.y)**2<=u.range*u.range)continue;const box=bounds[1-u.side],mx=Math.max(box.minX-u.x,0,u.x-box.maxX),my=Math.max(box.minY-u.y,0,u.y-box.maxY);if(mx*mx+my*my>384*384){u.targetId=null;continue}const bx=u.x/96|0,by=u.y/96|0;let best=null,bestD=Infinity;for(const {dx,dy}of TARGET_CELLS){const cx=bx+dx,cy=by+dy,mx=Math.max(cx*96-u.x,0,u.x-(cx+1)*96),my=Math.max(cy*96-u.y,0,u.y-(cy+1)*96);if(mx*mx+my*my>=bestD)continue;const bucket=bins[1-u.side].get(`${cx}:${cy}`);if(!bucket)continue;for(const v of bucket){const d=(u.x-v.x)**2+(u.y-v.y)**2;if(d<bestD){best=v;bestD=d}}}u.targetId=best?.id??null}
  if(treeHas(this.profile,'X23')){const swords=this.units.filter(u=>!u.side&&u.hp>0&&UNITS[u.type].treeRole==='flyingSword').sort((a,b)=>a.id-b.id);for(const u of swords){const leader=swords.find(v=>v.id<u.id&&v.targetId&&dist(v,u)<130);const shared=leader&&this.byId.get(leader.targetId);if(shared?.hp>0&&shared.side!==u.side)u.targetId=shared.id}}
 }
 // Fixed simulation ticks make combat outcomes independent of display frame pacing.
 advance(dt){if(this.phase!=='battle'||!Number.isFinite(dt)||dt<=0)return;this.frameRemainder=(this.frameRemainder||0)+Math.min(.1,dt);while(this.frameRemainder+1e-9>=1/60&&this.phase==='battle'){this.step(1/60);this.frameRemainder=Math.max(0,this.frameRemainder-1/60)}}
 step(dt){
  if(this.phase!=='battle'||!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.1,dt);this.time+=dt;this.aiClock-=dt;this.reinforceClock-=dt;
  for(const k in this.cooldowns)this.cooldowns[k]=Math.max(0,this.cooldowns[k]-dt);
  if(this.aiClock<=0){this.updateTargets();treeTick(this,.2);decideTactics(this);this.aiClock=.2}
  for(const u of this.units){if(u.hp<=0)continue;u.clock-=dt;u.flash=Math.max(0,u.flash-dt);u.boost=Math.max(0,u.boost-dt);u.stagger=Math.max(0,u.stagger-dt);if(u.stagger>0){u.walking=false;continue}if(tacticalMove(this,u,dt))continue;if(!u.side&&this.rally&&!u.rallyArrived){const goal={x:this.rally.x+(u.id%5-2)*12,y:this.rally.y+(Math.floor(u.id/5)%5-2)*12};enforceFieldBounds(this,goal);if(dist(u,goal)<24)u.rallyArrived=true;else{moveFieldUnit(this,u,goal,dt,u.speed*(u.boost>0?1.2:1));continue}}if(this.support(u))continue;if(u.ammo===0){u.range=20;u.ranged=false;u.kind='melee'}let t=this.byId?.get(u.targetId);if(t?.hp<=0)t=null;const d=t?dist(u,t):Infinity;
   const demolition=([9].includes(u.type)||UNITS[u.type].treeRole==='hammer')&&this.covers.find(c=>c.hp>0&&c.owner!==u.side&&c.material!=='stone'&&dist(u,c)<55);
   if(demolition&&u.clock<=0){demolition.hp=Math.max(0,demolition.hp-u.atk*1.7);u.clock=u.rate;u.walking=false;this.event('hit',u);continue}
   if(t&&d<=u.range){u.walking=false;if(u.clock<=0){this.hit(u,t);if(u.type===7)for(const v of this.units)if(v!==t&&v.side!==u.side&&v.hp>0&&dist(v,t)<65)this.hit(u,v,.45);if(u.ammo>0)u.ammo--;u.clock=u.rate;u.lastAttack=this.time;u.attackTarget={x:t.x,y:t.y};if(this.effects.length<75)this.effects.push(attackVisual(u,t));}continue}
   if(u.tactic==='ambush'){u.walking=false;continue}
   let goal=t||this.centers?.[1-u.side]||{x:u.side?150:this.width-150,y:this.height/2};if(!u.side&&this.rally&&!t)goal=this.rally;if(u.escortUntil>this.time){const ally=this.byId?.get(u.escortId);if(ally?.hp>0)goal=ally}if(u.waypoint){if(dist(u,u.waypoint)<22)u.waypoint=null;else goal=u.waypoint}
   const speed=u.speed*(u.escortUntil>this.time?1.6:1)*(u.boost>0?1.2:u.tactic==='charge'?1.15:1)*(this.terrain==='forest'&&u.y<this.height/3?.75:1);moveFieldUnit(this,u,goal,dt,speed,t?u.range*.85:0);
  }
  this.units=this.units.filter(u=>{if(u.hp<=0){this.dead[u.side]++;return false}return true});this.effects=this.effects.filter(e=>(e.life-=dt)>0);this.damageNumbers=this.damageNumbers.filter(e=>(e.life-=dt)>0);
  if(this.reinforceClock<=0){this.fill(0);this.fill(1);this.reinforceClock=1}
  this.checkResult();
 }
 summary(){const living=[0,0],rows=new Map();for(const u of this.units){if(u.hp<=0)continue;living[u.side]++;if(u.side===0){const row=rows.get(u.type)||{type:u.type,count:0,merc:0};row.count++;if(u.merc)row.merc++;rows.set(u.type,row)}}for(const u of this.reserves[0]){const row=rows.get(u.type)||{type:u.type,count:0,merc:0};row.count++;if(u.merc)row.merc++;rows.set(u.type,row)}return {result:this.result,time:this.time,active:living,reserve:this.reserves.map(a=>a.length),dead:[...this.dead],initial:[...this.initial],survivors:[...rows.values()]}}
}
