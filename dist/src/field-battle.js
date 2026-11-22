import {chapter5Attack,chapter5Tick,chapter5GuardDamage,chapter5Clear} from './chapter5-battle.js';
import {coverDeploymentArea,reinforcementArea,fieldGeometry,moveFieldUnit,enforceFieldBounds,DEFAULT_FIELD,EXPEDITION_FIELD_CAP} from './field-geometry.js';
import {assignEnemyLanes,liveBattlePower,normalizeSquadOrder} from './field-power.js';
import {enemySquadLayout,formationCells,formationPosition} from './field-formation.js';
import {recordDamage} from './field-damage.js';
import {decideTactics,tacticalMove,protectedBy} from './field-tactics.js';
import {attackVisual} from './field-attack-visuals.js';
import {UNITS,rank} from './game.js';
import {spiritHealingAmount} from './field-healing.js';
import {treeStats,treeGuard,treeDamage,treeTick,treeStagger,treeHealingTarget,treeHealAmount,treeAfterHeal} from './tree-battle.js';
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
 const roles={handgun:'短射程高单发，0.1秒弹道后命中，慢速换弹',grenadier:'0.36秒爆弹越低掩体，落点半径42内最多3敌；副目标35%伤害',goldGuard:'接敌时每战一次保护自己和70内最多3友军；8秒内首次达到最大生命12%的重击减伤20%，同战只受护一次',flameTalisman:'0.65秒后落点半径45内最多3敌；副目标30%伤害，可走位躲避；燃烧每秒8%攻击、持续2秒，全来源只保留一层',axe:'每两次命中造成短暂硬直',sling:'远程持续压制',qiGuard:'鼓舞时触发短时护气',herbalist:'在掩体附近治疗受伤友军',spear:'架矛减轻冲锋伤害',hammer:'重击敌方木掩体',bow:'快速远程射击',qiSword:'短冲支援附近受伤友军',bronzeSword:'格挡近战并加速反击',bronzeShield:'与低护盾友军换位',crossbow:'削减护盾并对护盾目标增伤',talisman:'为掩体附近的队友施加护气',ironSpear:'架枪抵挡冲锋并造成硬直',cavalry:'鼓舞期间冲锋增伤',flyingSword:'飞剑无视低掩体',spiritMedic:'治疗附近单个友军并施加护气；同一目标2秒内连续受疗递减，最低25%' };
 return roles[role]||['近战突击','远程投石','护盾吸收部分远程伤害，耐久可耗尽','灵力穿透一半掩体减伤','高速远程连射','对远程兵伤害提高 35%','优先治疗附近受伤友军','攻击溅射附近敌军','每两次命中造成短暂硬直','重击敌方木掩体','架矛减轻冲锋伤害','携带 4 支投矛，用尽后近战','远程持续压制','快速远程射击'][type]||'按兵种基础属性作战';
}
export const HIGHLIGHT_CAP=48;
export const AUDIO_QUEUE_CAP=16;
export const CHARGE_BURST_MULTIPLIER=1.5;
export class FieldBattle {
 constructor({player=[],enemy=[],initialCap=500,playerCap,enemyCap,terrain='plain',site=null,seed=1,profile=null,width,height,scenicField=false,wideField=false}={}){
  const geometry=fieldGeometry({width,height,wideField});this.width=geometry.width;this.height=geometry.height;this.seed=seed>>>0;this.terrain=terrain;this.site=site||null;this.initialCap=limit(Math.floor(initialCap)||200,1,500);this.phase='deploy';this.result=null;this.time=0;this.units=[];this.effects=[];this.highlights=[];this.audioQueue=[];this.shake={time:0,duration:0,power:0};this.squadLoss=new Map();this.squadPeaks=new Map();this.squadOrders=new Map();this.squadCenters=new Map();this.initialPower=null;this.damageNumbers=[];this.covers=[];this.reserves=[[],[]];this.dead=[0,0];this.participatingTypes=new Set();this.original=[[],[]];this.initial=[0,0];this.rally=null;this.cooldowns={rally:0,heal:0};this.nextId=1;this.highlightSeq=1;this.aiClock=0;this.reinforceClock=0;this.lastDamage=0;this.profile=profile||{};this.research=civilizationLearned(this.profile);this.unitDefinitions=UNITS;this.chapter5Enabled=[...player,...enemy].some(r=>r.type>=30&&r.type<=33);
  this.scenicField=scenicField;
  this.wideField=wideField;
  // Explicit side limits override the legacy shared cap; neither side borrows the other's limit.
  const maxCap=scenicField||wideField?EXPEDITION_FIELD_CAP:500;
  this.playerCap=playerCap==null?this.initialCap:limit(Math.floor(playerCap)||1,1,maxCap);
  this.enemyCap=enemyCap==null?this.initialCap:limit(Math.floor(enemyCap)||1,1,maxCap);
  for(const [side,rows]of [player,enemy].entries()){
   let total=0;
   for(const row of rows){if(!Number.isInteger(row.type)||!UNITS[row.type])continue;const count=limit(Math.floor(row.count)||0,0,1000-total),level=limit(Math.floor(row.level)||1,1,80);this.original[side].push({type:row.type,count,level,merc:Math.min(count,row.merc||0)});for(let i=0;i<count;i++)this.reserves[side].push({type:row.type,level,skill:row.skill||0,merc:i<(row.merc||0)});total+=count;if(total>=1000)break}
   this.initial[side]=total;
   for(let i=this.reserves[side].length-1;i>0;i--){const j=Math.floor(this.random()*(i+1));[this.reserves[side][i],this.reserves[side][j]]=[this.reserves[side][j],this.reserves[side][i]]}
   if(!side)this.formationRoster=this.reserves[side].slice();
   this.fill(side);
  }
 }
 random(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296}
 deployFormation(slots){
  if(this.phase!=='deploy'||!Array.isArray(slots)||slots.length!==9)return false;
  const byType=new Map();
  for(const row of this.formationRoster){
   if(!byType.has(row.type))byType.set(row.type,[]);
   byType.get(row.type).push(row);
  }
  let total=0;
  const selected=new Set(),groups=[];
  for(let slot=0;slot<slots.length;slot++){
   const entry=slots[slot];
   if(entry===null)continue;
   if(!entry||!Number.isSafeInteger(entry.type)||!Number.isSafeInteger(entry.count)||entry.count<1)return false;
   const available=byType.get(entry.type);
   total+=entry.count;
   if(!available||entry.count>available.length||total>this.playerCap)return false;
   const group=available.splice(0,entry.count);
   group.forEach(row=>selected.add(row));
   groups.push({slot,group});
  }
  if(!total)return false;

  // Initial friendly IDs were allocated first, and this roster fits that original range.
  const cells=formationCells(this.width,this.height,this.wideField),deployed=[];
  this.squadOrders=new Map();
  let id=1,seed=this.seed;
  for(const {slot,group} of groups){
   const order=normalizeSquadOrder(this,slots,slot,slots[slot]?.order);
   if(order)this.squadOrders.set(slot,order);
   for(const [index,row] of group.entries()){
    const pos=enforceFieldBounds(this,formationPosition(cells[slot],index,group.length));
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    deployed.push({...this.createUnit(0,row,pos.x,pos.y,id++,seed/4294967296*.7),squad:slot});
   }
  }
  this.units=[...deployed,...this.units.filter(unit=>unit.side)];
  this.reserves[0]=this.formationRoster.filter(row=>!selected.has(row));
  this.formationCap=total;
  return true;
 }
 arrangeEnemySquads(){
  if(this.phase!=='deploy')return;
  const cells=formationCells(this.width,this.height,this.wideField);
  for(const {slot,group} of enemySquadLayout(this.units.filter(unit=>unit.side===1))){
   if(slot===undefined)continue;
   const cell=cells[slot];
   for(const [i,unit] of group.entries()){
    const raw=formationPosition(cell,i,group.length);
    const pos=enforceFieldBounds(this,{x:this.width-raw.x,y:raw.y});
    unit.x=pos.x;
    unit.y=pos.y;
    unit.squad=slot;
   }
  }
  assignEnemyLanes(this);
 }
 createUnit(side,row,x,y,id=this.nextId++,clock=this.random()*.7){
   const base=UNITS[row.type],nodes=side?new Set():this.research;
   const c=side?base:treeStats(this.profile,base,civilizationStats(base,row.type,nodes));
   const upgradeIndex=base.upgrade??(row.type<3?row.type:row.type===3||row.type===6?1:row.type===4||row.type===7?2:0);
   const legacy=side?1:1+(this.profile.upgrades?.[upgradeIndex]||0)*.14+expeditionCommanderBonus(this.profile);
   const scale=(1+(row.level-1)*.09)*legacy;
   const guard=row.type===2?100*(nodes.has('P06')?1.12:1)+(nodes.has('S15')?18:0):treeGuard(base,side?{}:this.profile);
   return {id,...row,side,x,y,hp:c.hp*scale,maxHp:c.hp*scale,atk:c.atk*scale*(1+(row.skill||0)*.05),range:c.range>60?Math.min(240,c.range*.7)+(!side&&row.type===30&&treeHas(this.profile,'T28')?10:0):Math.max(19,c.range*.58),speed:Math.max(35,c.speed*.58),rate:c.rate,clock,targetId:null,flash:0,boost:0,kind:c.range>60?'ranged':guard>0?'shield':'melee',guard,guardMax:guard,ammo:row.type===11?4:null,stagger:0,walking:false,tactic:'advance',ranged:c.range>60};
 }
 fill(side){
  const cap=side?this.enemyCap:this.formationCap??this.playerCap;
  const entrance=reinforcementArea(this,side);
  let n=this.units.filter(u=>u.side===side&&u.hp>0).length;
  while(n<cap&&this.reserves[side].length){
   const row=this.reserves[side].shift();
   if(!side&&this.phase==='battle')this.participatingTypes.add(row.type);
   const slot=n++,rows=Math.min(22,Math.max(6,Math.ceil(Math.sqrt(Math.min(cap,this.initial[side]))))),col=Math.floor(slot/rows),r=slot%rows,spacing=Math.min(2.4,Math.max(1,Math.sqrt(100/Math.max(1,Math.min(cap,this.initial[side])))));
   const rear=170+col*16*spacing;
   let x=side?this.width-rear:rear;
   let y=this.height/2+(r-(rows-1)/2)*28*spacing;
   // The wider battlefield's reinforcements enter along the rear roads outside the initial view.
   if(entrance){
    const depth=Math.min((col%9)*15*spacing,entrance.right-entrance.left);
    x=side?entrance.right-depth:entrance.left+depth;
    y=limit(y,entrance.top,entrance.bottom);
   }
   const unit=this.createUnit(side,row,x,y);
   if(this.scenicField&&this.phase==='battle')unit.squad=9+row.type;
   this.units.push(unit);
  }
 }
 event(kind,u){if(this.effects.length<75)this.effects.push({kind,x:u.x,y:u.y,life:.4})}
 // Bounded presentation-only channels; never touch battle.random().
 pushHighlight(entry){
  if(!entry)return;
  if(entry.kind==='coverHit'){
   const existing=this.highlights.find(h=>h.kind==='coverHit'&&h.coverId===entry.coverId);
   if(existing){
    existing.hp=entry.hp;existing.maxHp=entry.maxHp;existing.life=entry.duration;existing.hitY=entry.hitY;existing.fromSide=entry.fromSide;
    existing.hits=(existing.hits||1)+1;
    return;
   }
  }
  if(this.highlights.length>=HIGHLIGHT_CAP){
   const drop=this.highlights.findIndex(h=>h.kind==='death');
   this.highlights.splice(drop>=0?drop:0,1);
  }
  this.highlights.push({seq:this.highlightSeq++,...entry});
 }
 pushAudio(kind,intensity=1){
  if(this.audioQueue.length>=AUDIO_QUEUE_CAP)return;
  const existing=this.audioQueue.find(e=>e.kind===kind);
  if(existing){existing.intensity=Math.max(existing.intensity,intensity);return}
  this.audioQueue.push({kind,intensity});
 }
 drainAudio(){const list=this.audioQueue;this.audioQueue=[];return list}
 triggerShake(power=2,duration=.11){
  if(power>=this.shake.power||this.shake.time<=0){
   this.shake={time:duration,duration,power:Math.min(4.5,power)};
  }
 }
 hit(u,t,multiplier=1,options={}){
  if(!t||t.hp<=0||t.side===u.side)return;
  const chargeBurst=Boolean(!options.burn&&!u.ranged&&u.chargeBurst&&u.tactic==='charge');
  let damage=u.atk*multiplier*(u.boost>0?1.3:1)*(chargeBurst?CHARGE_BURST_MULTIPLIER:1);
  if(u.type===5&&t.ranged)damage*=1.35;
  if(u.ranged&&t.guard>0){const absorb=Math.min(t.guard,damage*.25);t.guard-=absorb;damage-=absorb;if(absorb>0)this.pushAudio('block',.6)}
  if(u.ranged&&this.terrain==='forest'&&t.y<this.height/3)damage*=.65;
  const cover=!options.skipCover&&!options.burn&&u.ranged&&UNITS[u.type].treeRole!=='flyingSword'&&this.covers.find(c=>protectedBy(c,u,t));
  if(cover){
   const beforeCover=cover.hp;
   const absorb=Math.min(cover.hp,damage*(u.type===3?.225:.45));
   cover.hp-=absorb;damage-=absorb;
   if(absorb>0){
    this.pushHighlight({kind:'coverHit',coverId:cover.id,x:cover.x,y:cover.y,hitY:limit(t.y,cover.y-34,cover.y+34),fromSide:u.side,hp:cover.hp,maxHp:cover.maxHp,material:cover.material,life:1.1,duration:1.1});
    this.pushAudio('block',.85);
   }
   if(beforeCover>0&&cover.hp<=0){
    this.pushHighlight({kind:'coverBreak',x:cover.x,y:cover.y,material:cover.material,life:.95,duration:.95});
    this.triggerShake(3,.14);
    this.pushAudio('shatter',1);
   }
  }
  if([8,14].includes(u.type)&&!UNITS[u.type].treeRole){t.poise=(t.poise||0)+5;if(t.poise>=10){t.stagger=treeStagger(this,t,.35);t.poise=0}}
  if(t.type===10&&!t.walking&&u.tactic==='charge')damage*=.8;
  damage=treeDamage(this,u,t,damage);
  const realBurst=chargeBurst&&u.chargeBurst;
  if(realBurst){
   u.chargeBurst=false;
   this.pushHighlight({kind:'chargeStrike',x:t.x,y:t.y,side:u.side,life:.42,duration:.42});
   this.triggerShake(1.8,.08);
  }
  damage=chapter5GuardDamage(this,t,damage);
  const hpBefore=t.hp;t.hp-=damage;
  const dealt=Math.max(0,hpBefore-Math.max(0,t.hp));
  const critical=Boolean(realBurst||options.blast||(dealt>=25&&dealt>=t.maxHp*.28));
  recordDamage(this,t,dealt,{critical});
  t.flash=.14;t.lastThreat=this.time;this.lastDamage=this.time;
  if(!options.burn)this.pushAudio(u.ranged?'volley':'clash',critical?1:.65);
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

 start(){
  if(this.phase!=='deploy')return false;
  this.phase='battle';
  for(const unit of this.units)if(!unit.side&&unit.hp>0)this.participatingTypes.add(unit.type);
  if(this.scenicField&&(!this.enemyLanes||!this.enemyLanes.size))assignEnemyLanes(this);
  const power=liveBattlePower(this);
  this.initialPower={player:Math.max(1,power.player.power),enemy:Math.max(1,power.enemy.power)};
  this.checkResult();
  return true;
 }
 skillCooldown(kind){return kind==='heal'?(treeHas(this.profile,'B04')?24:28):22}
 coverMaterial(){return this.research.has('S17')||treeHas(this.profile,'B06')?'stone':'wood'}
 deployCover(x,y){
  const {left,right,top,bottom}=coverDeploymentArea(this);
  if(this.phase!=='deploy'||this.covers.length>=3||!Number.isFinite(x)||!Number.isFinite(y)||
   x<left||x>right||y<top||y>bottom||this.covers.some(c=>Math.hypot(x-c.x,y-c.y)<130))return false;
  const stone=this.coverMaterial()==='stone',hp=stone?336:260;
  this.covers.push({x,y,hp,maxHp:hp,material:stone?'stone':'wood',id:this.covers.length,owner:0});
  return true;
 }
 removeCover(){if(this.phase!=='deploy')return false;return !!this.covers.pop()}
 setRally(x,y){if(this.phase!=='battle'||!Number.isFinite(x)||!Number.isFinite(y))return false;this.rally={x:limit(x,100,this.width-100),y:limit(y,60,this.height-60),issued:this.time};enforceFieldBounds(this,this.rally);for(const u of this.units)if(!u.side)u.rallyArrived=false;return true}
 useSkill(kind){if(this.phase!=='battle'||!Object.hasOwn(this.cooldowns,kind)||this.cooldowns[kind]>0)return false;this.cooldowns[kind]=this.skillCooldown(kind);for(const u of this.units)if(!u.side&&u.hp>0){if(kind==='heal')u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.22);else u.boost=7}if(this.effects.length<75)this.effects.push({kind,x:240,y:this.height/2,life:1});return true}
 retreat(){if(this.result)return false;this.result='retreat';this.phase='result';chapter5Clear(this);return true}
 checkResult(){
  const alive=[0,0];for(const unit of this.units)if(unit.hp>0)alive[unit.side]++;
  if(alive[0]+this.reserves[0].length===0)this.result='lose';
  else if(alive[1]+this.reserves[1].length===0)this.result='win';
  else if(this.time>=240)this.result='retreat';
  else if(this.time>70&&this.time-this.lastDamage>55){
   // A long rally order on the wider field can be active before either side takes damage.
   if(this.wideField&&this.rally&&this.units.some(unit=>!unit.side&&unit.hp>0&&!unit.rallyArrived&&unit.walking)){
    this.lastRallyMovement=this.time;
   }
   if(this.time-(this.lastRallyMovement??-Infinity)>15)this.result='retreat';
  }
  if(this.result){this.phase='result';chapter5Clear(this)}
 }
 updateTargets(){
  const bins=[new Map(),new Map()];const centers=[{x:0,y:0,n:0},{x:0,y:0,n:0}],bounds=[{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity},{minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity}];
  const squadAcc=new Map();
  for(const u of this.units){if(u.hp<=0)continue;const k=`${u.x/96|0}:${u.y/96|0}`;const a=bins[u.side].get(k)||[];a.push(u);bins[u.side].set(k,a);centers[u.side].x+=u.x;centers[u.side].y+=u.y;centers[u.side].n++;const box=bounds[u.side];box.minX=Math.min(box.minX,u.x);box.maxX=Math.max(box.maxX,u.x);box.minY=Math.min(box.minY,u.y);box.maxY=Math.max(box.maxY,u.y);if(!u.side&&u.squad!=null){const s=squadAcc.get(u.squad)||{x:0,y:0,n:0};s.x+=u.x;s.y+=u.y;s.n++;squadAcc.set(u.squad,s)}}
  for(const c of centers)if(c.n){c.x/=c.n;c.y/=c.n}
  this.squadCenters=new Map();
  for(const [slot,s]of squadAcc)this.squadCenters.set(slot,{x:s.x/s.n,y:s.y/s.n,count:s.n});
  for(const [slot,order]of this.squadOrders)if(order.kind==='escort'&&!this.squadCenters.has(order.targetSlot))this.squadOrders.delete(slot);
  this.centers=centers;this.byId=new Map(this.units.map(u=>[u.id,u]));
  for(const u of this.units){
   if(u.hp<=0)continue;
   const order=!u.side&&u.squad!=null?this.squadOrders.get(u.squad):null;
   const anchor=order?.kind==='escort'?this.squadCenters.get(order.targetSlot):order?.kind==='hold'||order?.kind==='intercept'?order:null;
   const existing=this.byId.get(u.targetId);
   if(existing?.hp>0&&(existing.x-u.x)**2+(existing.y-u.y)**2<=u.range*u.range)continue;
   const box=bounds[1-u.side],mx=Math.max(box.minX-u.x,0,u.x-box.maxX),my=Math.max(box.minY-u.y,0,u.y-box.maxY);
   if(!anchor&&mx*mx+my*my>384*384){u.targetId=null;continue}
   const ref=anchor||u;
   const bx=ref.x/96|0,by=ref.y/96|0;let best=null,bestD=Infinity;
   for(const {dx,dy}of TARGET_CELLS){
    const cx=bx+dx,cy=by+dy,rx=Math.max(cx*96-ref.x,0,ref.x-(cx+1)*96),ry=Math.max(cy*96-ref.y,0,ref.y-(cy+1)*96);
    if(rx*rx+ry*ry>=bestD)continue;
    const bucket=bins[1-u.side].get(`${cx}:${cy}`);
    if(!bucket)continue;
    for(const v of bucket){
     const d=(ref.x-v.x)**2+(ref.y-v.y)**2;
     if(d<bestD){best=v;bestD=d}
    }
   }
   u.targetId=best?.id??null;
  }
  if(treeHas(this.profile,'X23')){const swords=this.units.filter(u=>!u.side&&u.hp>0&&UNITS[u.type].treeRole==='flyingSword').sort((a,b)=>a.id-b.id);for(const u of swords){const leader=swords.find(v=>v.id<u.id&&v.targetId&&dist(v,u)<130);const shared=leader&&this.byId.get(leader.targetId);if(shared?.hp>0&&shared.side!==u.side)u.targetId=shared.id}}
 }
 // Fixed simulation ticks make combat outcomes independent of display frame pacing.
 advance(dt,rate=1){
  if(this.phase!=='battle'||!Number.isFinite(dt)||dt<=0||!Number.isFinite(rate)||rate<1||rate>3)return;
  this.frameRemainder=(this.frameRemainder||0)+Math.min(.1,dt)*rate;
  while(this.frameRemainder+1e-9>=1/60&&this.phase==='battle'){
   this.step(1/60);this.frameRemainder=Math.max(0,this.frameRemainder-1/60);
  }
 }
 step(dt){
  if(this.phase!=='battle'||!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.1,dt);this.time+=dt;this.aiClock-=dt;this.reinforceClock-=dt;chapter5Tick(this,dt);
  for(const k in this.cooldowns)this.cooldowns[k]=Math.max(0,this.cooldowns[k]-dt);
  if(this.aiClock<=0){this.updateTargets();treeTick(this,.2);decideTactics(this);this.aiClock=.2}
  for(const u of this.units){if(u.hp<=0)continue;u.clock-=dt;u.flash=Math.max(0,u.flash-dt);u.boost=Math.max(0,u.boost-dt);u.stagger=Math.max(0,u.stagger-dt);if(u.stagger>0){u.walking=false;continue}if(tacticalMove(this,u,dt))continue;if(!u.side&&this.rally&&!u.rallyArrived){const goal={x:this.rally.x+(u.id%5-2)*12,y:this.rally.y+(Math.floor(u.id/5)%5-2)*12};enforceFieldBounds(this,goal);if(dist(u,goal)<24)u.rallyArrived=true;else{moveFieldUnit(this,u,goal,dt,u.speed*(u.boost>0?1.2:1));continue}}if(this.support(u))continue;if(u.ammo===0){u.range=20;u.ranged=false;u.kind='melee'}let t=this.byId?.get(u.targetId);if(t?.hp<=0)t=null;const d=t?dist(u,t):Infinity;
   const demolition=([9].includes(u.type)||UNITS[u.type].treeRole==='hammer')&&this.covers.find(c=>c.hp>0&&c.owner!==u.side&&c.material!=='stone'&&dist(u,c)<55);
   if(demolition&&u.clock<=0){
    const beforeCover=demolition.hp;
    demolition.hp=Math.max(0,demolition.hp-u.atk*1.7);u.clock=u.rate;u.walking=false;this.event('hit',u);
    this.pushHighlight({kind:'coverHit',coverId:demolition.id,x:demolition.x,y:demolition.y,hitY:demolition.y,fromSide:u.side,hp:demolition.hp,maxHp:demolition.maxHp,material:demolition.material,life:1.1,duration:1.1});
    if(beforeCover>0&&demolition.hp<=0){this.pushHighlight({kind:'coverBreak',x:demolition.x,y:demolition.y,material:demolition.material,life:.95,duration:.95});this.triggerShake(3,.14);this.pushAudio('shatter',1)}else this.pushAudio('block',.9);
    continue;
   }
   if(t&&d<=u.range){u.walking=false;if(u.clock<=0){const delayed=chapter5Attack(this,u,t);if(!delayed)this.hit(u,t,1,{blast:u.type===7});if(u.type===7){for(const v of this.units)if(v!==t&&v.side!==u.side&&v.hp>0&&dist(v,t)<65)this.hit(u,v,.45);this.pushHighlight({kind:'blast',x:t.x,y:t.y,radius:65,side:u.side,flame:false,life:.42,duration:.42});this.triggerShake(2,.1);this.pushAudio('blast',.9)}if(u.ammo>0)u.ammo--;u.clock=u.rate;u.lastAttack=this.time;u.attackTarget={x:t.x,y:t.y};if(!delayed&&this.effects.length<75)this.effects.push(attackVisual(u,t));}continue}
   if(u.tactic==='ambush'){u.walking=false;continue}
   u.orderState='';
   let goal=t||this.centers?.[1-u.side]||{x:u.side?150:this.width-150,y:this.height/2};
   const order=!u.side&&u.squad!=null?this.squadOrders.get(u.squad):null;
   if(order){
    const spreadX=(u.id%5-2)*11,spreadY=(Math.floor(u.id/5)%5-2)*11;
    if(order.kind==='hold'){
     const post=enforceFieldBounds(this,{x:order.x+spreadX,y:order.y+spreadY});
     const awayFromPost=dist(u,order);
     const enemyNearPost=t&&dist(t,order)<=Math.max(175,u.range+55);
     u.orderState='守线';
     if(awayFromPost>135||!enemyNearPost){
      goal=post;
      if(dist(u,post)<18&&!enemyNearPost){u.walking=false;continue}
     }else goal=t;
    }else if(order.kind==='intercept'){
     const post=enforceFieldBounds(this,{x:order.x+spreadX,y:order.y+spreadY});
     const awayFromPost=dist(u,order);
     const enemyNearPost=t&&dist(t,order)<=Math.max(210,u.range+70);
     if(awayFromPost>125){
      u.orderState='绕行';
      goal=post;
     }else{
      u.orderState='拦截';
      if(enemyNearPost)goal=t;
      else if(dist(u,post)<20){u.walking=false;continue}
      else goal=post;
     }
    }else if(order.kind==='escort'){
     const vip=this.squadCenters.get(order.targetSlot);
     if(vip){
      u.orderState='护卫';
      const guardPoint=enforceFieldBounds(this,{x:vip.x+26+spreadX,y:vip.y+spreadY});
      const threatNearVip=t&&dist(t,vip)<=Math.max(195,u.range+60);
      if(dist(u,vip)>125||!threatNearVip){
       goal=guardPoint;
       if(dist(u,guardPoint)<22&&!threatNearVip){u.walking=false;continue}
      }else goal=t;
     }
    }
   }else if(u.side===1&&this.enemyLanes?.get(u.id)?.waypoint){
    const rec=this.enemyLanes.get(u.id);
    if(dist(u,rec.waypoint)<95||(t&&d<185))rec.waypoint=null;
    else goal=rec.waypoint;
   }
   if(!u.side&&this.rally&&!t)goal=this.rally;if(u.escortUntil>this.time){const ally=this.byId?.get(u.escortId);if(ally?.hp>0)goal=ally}if(u.waypoint){if(dist(u,u.waypoint)<22)u.waypoint=null;else goal=u.waypoint}
   const speed=u.speed*(u.escortUntil>this.time?1.6:1)*(u.boost>0?1.2:u.tactic==='charge'?1.15:1)*(this.terrain==='forest'&&u.y<this.height/3?.75:1);moveFieldUnit(this,u,goal,dt,speed,t&&goal===t?u.range*.85:0);
  }
  const squadAlive=new Map(),fallenSquads=new Map();
  for(const u of this.units){
   const key=u.squad!=null?`${u.side}:${u.squad}`:null;
   if(u.hp>0&&key){
    const count=(squadAlive.get(key)||0)+1;
    squadAlive.set(key,count);
    if(count>(this.squadPeaks.get(key)||0))this.squadPeaks.set(key,count);
   }
  }
  this.units=this.units.filter(u=>{
   if(u.hp<=0){
    this.dead[u.side]++;
    this.pushHighlight({kind:'death',x:u.x,y:u.y,side:u.side,life:.42,duration:.42});
    if(u.squad!=null){
     const key=`${u.side}:${u.squad}`;
     const info=fallenSquads.get(key)||{count:0,x:0,y:0,side:u.side};
     info.count++;info.x+=u.x;info.y+=u.y;
     fallenSquads.set(key,info);
    }
    return false;
   }
   return true;
  });
  for(const [key,info]of fallenSquads){
   const prev=this.squadLoss.get(key);
   this.squadLoss.set(key,{delta:(prev&&prev.until>this.time?prev.delta:0)+info.count,until:this.time+.65});
   if(!squadAlive.has(key)&&(this.squadPeaks.get(key)||0)>=3){
    this.squadPeaks.set(key,0);
    this.pushHighlight({kind:'squadWipe',x:info.x/info.count,y:info.y/info.count,side:info.side,life:1.15,duration:1.15});
    this.triggerShake(3.4,.15);
    this.pushAudio('shatter',1);
   }
  }
  for(const [key,val]of this.squadLoss)if(val.until<=this.time)this.squadLoss.delete(key);
  this.effects=this.effects.filter(e=>(e.life-=dt)>0);
  this.highlights=this.highlights.filter(h=>(h.life-=dt)>0);
  this.damageNumbers=this.damageNumbers.filter(e=>(e.life-=dt)>0);
  if(this.shake.time>0)this.shake.time=Math.max(0,this.shake.time-dt);
  if(this.reinforceClock<=0){this.fill(0);this.fill(1);this.reinforceClock=1}
  this.checkResult();
 }
 summary(){const living=[0,0],rows=new Map();for(const u of this.units){if(u.hp<=0)continue;living[u.side]++;if(u.side===0){const row=rows.get(u.type)||{type:u.type,count:0,merc:0};row.count++;if(u.merc)row.merc++;rows.set(u.type,row)}}for(const u of this.reserves[0]){const row=rows.get(u.type)||{type:u.type,count:0,merc:0};row.count++;if(u.merc)row.merc++;rows.set(u.type,row)}return {result:this.result,time:this.time,active:living,reserve:this.reserves.map(a=>a.length),dead:[...this.dead],initial:[...this.initial],survivors:[...rows.values()]}}
}
