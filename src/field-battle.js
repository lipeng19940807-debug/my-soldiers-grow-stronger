import {effectiveSquadOrder,receivesRally,reinforcementSlot,squadCounts,validEscort} from './field-command.js';
import {FieldSpatial,visitFieldNeighbors} from './field-spatial.js';
import {fieldObjectives,fieldAttackRange,advanceObjectives,terrainDamageFactor} from './field-objectives.js';
import {chapter5Attack,chapter5Tick,chapter5GuardDamage,chapter5Clear} from './chapter5-battle.js';
import {coverDeploymentArea,reinforcementArea,inFieldForest,fieldGeometry,moveFieldUnit,enforceFieldBounds,DEFAULT_FIELD,EXPEDITION_FIELD_CAP} from './field-geometry.js';
import {assignEnemyLanes,liveBattlePower,normalizeSquadOrder} from './field-power.js';
import {enemySquadLayout,formationCells,formationPosition} from './field-formation.js';
import {recordDamage} from './field-damage.js';
import {decideTactics,tacticalMove,protectedBy} from './field-tactics.js';
import {attackVisual} from './field-attack-visuals.js';
import {UNITS,rank} from './game.js';
import {applyFieldWard, expeditionFieldGrowth, isFieldShield} from './expedition-synergies.js';
import {spiritHealingAmount} from './field-healing.js';
import {treeStats,treeGuard,treeDamage,treeTick,treeStagger,treeHealingTarget,treeHealAmount,treeAfterHeal} from './tree-battle.js';
import {civilizationStats,civilizationLearned} from './civilization-battle.js';
import {treeHas} from './tree-progression.js';
export const expeditionCommanderBonus=p=>Math.min(79,Math.max(0,rank(p)-1))*.025;
export const FIELD=DEFAULT_FIELD;
const limit=(n,a,b)=>Math.max(a,Math.min(b,n));
const dist=(a,b)=>{const dx=a.x-b.x,dy=a.y-b.y;return Math.sqrt(dx*dx+dy*dy)};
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
  this.fieldGrowth=expeditionFieldGrowth(this.profile);
  this.friendlySquadLosses=new Set();
  this.woundedSide=[false,false];
  this.deployedTypes=[];
  this.startingOrders=new Map();
  this.fullAssault=false;
  this.scenicField=scenicField;
  this.wideField=wideField;
  this.objectives=fieldObjectives(this);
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
   if(order&&(order.kind!=='escort'||validEscort(this.squadOrders,slot,order.targetSlot)))this.squadOrders.set(slot,order);
   for(const [index,row] of group.entries()){
    const pos=enforceFieldBounds(this,formationPosition(cells[slot],index,group.length));
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    deployed.push({...this.createUnit(0,row,pos.x,pos.y,id++,seed/4294967296*.7),squad:slot});
   }
  }
  this.units=[...deployed,...this.units.filter(unit=>unit.side)];
  this.reserves[0]=this.formationRoster.filter(row=>!selected.has(row));
  this.deployedTypes=slots.map(entry=>entry?.type??null);
  this.startingOrders=new Map(this.squadOrders);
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
   return {id,...row,side,x,y,hp:c.hp*scale,maxHp:c.hp*scale,atk:c.atk*scale*(1+(row.skill||0)*.05),range:c.range>65?Math.min(240,c.range*.7)+(!side&&row.type===30&&treeHas(this.profile,'T28')?10:0):Math.max(19,c.range*.58),speed:Math.max(35,c.speed*.58),rate:c.rate,clock,targetId:null,flash:0,boost:0,kind:c.range>65?'ranged':guard>0?'shield':'melee',guard,guardMax:guard,ammo:row.type===11?4:null,stagger:0,walking:false,tactic:'advance',ranged:c.range>65};
 }
 fill(side){
  const cap=side?this.enemyCap:this.formationCap??this.playerCap;
  const entrance=reinforcementArea(this,side);
  let n=this.units.filter(u=>u.side===side&&u.hp>0).length;
  const joining=!side&&n<cap&&this.phase==='battle'&&this.deployedTypes.length?squadCounts(this):null;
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
   if(joining)unit.squad=reinforcementSlot(this,row.type,joining);
   else if(this.scenicField&&this.phase==='battle')unit.squad=9+row.type;
   this.units.push(unit);
   this.spatial?.add(unit);
   if(unit.type===32)this.guardCasters?.push(unit);
   this.byId?.set(unit.id,unit);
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
  const chargedHit=Boolean(!options.burn&&!u.ranged&&u.chargeBurst&&u.tactic==='charge');
  const chargeBurst=chargedHit&&!inFieldForest(this,t)&&!inFieldForest(this,u);
  if(chargedHit&&!chargeBurst)u.chargeBurst=false;
  let damage=u.atk*multiplier*(u.boost>0?1.3:1)*(chargeBurst?(u.side===0&&this.fieldGrowth.chargeBurst?1.65:CHARGE_BURST_MULTIPLIER):1);
  if(u.type===5&&t.ranged)damage*=1.35;
  if(u.ranged&&t.guard>0){const absorb=Math.min(t.guard,damage*.25);t.guard-=absorb;damage-=absorb;if(absorb>0)this.pushAudio('block',.6)}
  if(u.ranged&&inFieldForest(this,t))damage*=.65;
  const cover=!options.skipCover&&!options.burn&&u.ranged&&UNITS[u.type].treeRole!=='flyingSword'&&this.covers.find(c=>protectedBy(c,u,t));
  if(cover){
   const beforeCover=cover.hp;
   const coverShare=cover.owner===0&&t.side===0&&this.fieldGrowth.cover?.55:.45;
   const absorb=Math.min(cover.hp,damage*coverShare*(u.type===3?.5:1));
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
  damage*=terrainDamageFactor(this,u,t,options);
  damage=treeDamage(this,u,t,damage);
  const realBurst=chargeBurst&&u.chargeBurst;
  if(realBurst){
   u.chargeBurst=false;
   this.pushHighlight({kind:'chargeStrike',x:t.x,y:t.y,side:u.side,life:.42,duration:.42});
   this.triggerShake(1.8,.08);
  }
  damage=chapter5GuardDamage(this,t,damage);
  const hpBefore=t.hp;t.hp-=damage;
  if(t.hp>0&&t.maxHp-t.hp>=8)this.woundedSide[t.side]=true;
  const dealt=Math.max(0,hpBefore-Math.max(0,t.hp));
  const critical=Boolean(realBurst||options.blast||(dealt>=25&&dealt>=t.maxHp*.28));
  recordDamage(this,t,dealt,{critical});
  t.flash=.14;t.lastThreat=this.time;this.lastDamage=this.time;
  if(!options.burn)this.pushAudio(u.ranged?'volley':'clash',critical?1:.65);
 }
 support(u){
  if(u.clock>0)return false;
  if(u.type!==6&&u.type!==17&&u.type!==29)return false;
  let ally=treeHealingTarget(this,u);
  if(u.type===6){
   let missing=0;
   visitFieldNeighbors(this,u.side,u,190,(v,d2)=>{
    const loss=v.maxHp-v.hp;
    if(v!==u&&loss>=8&&d2<190*190&&(loss>missing||(loss===missing&&v.id<ally.id))){ally=v;missing=loss}
   });
  }
  if(!ally)return false;
  const amount=u.type===6?25*(u.maxHp/UNITS[6].hp):treeHealAmount(this,u)*(u.maxHp/UNITS[u.type].hp);
  const received=u.type===29?spiritHealingAmount(ally,this.time,amount):amount;
  this.healUnit(ally,received);treeAfterHeal(this,u,ally);this.event('heal',ally);u.clock=u.rate;u.walking=false;return true;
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
 healUnit(unit,amount){
  unit.hp=Math.min(unit.maxHp,unit.hp+amount);
  if(unit.side===0&&isFieldShield(unit)&&this.fieldGrowth.synergies.has('shield')){
   unit.guard=Math.min(unit.guardMax,unit.guard+unit.guardMax*.12);
  }
 }
 skillCooldown(kind){
  if(kind==='heal')return treeHas(this.profile,'B04')?24:28;
  return this.fieldGrowth.rallyCooldown?19:22;
 }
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
 setRally(x,y){if(this.phase!=='battle'||!Number.isFinite(x)||!Number.isFinite(y))return false;this.fullAssault=false;this.rally={x:limit(x,100,this.width-100),y:limit(y,60,this.height-60),issued:this.time};enforceFieldBounds(this,this.rally);for(const u of this.units)if(receivesRally(this,u))u.rallyArrived=false;this.aiClock=0;return true}
 useSkill(kind){
  if(this.phase!=='battle'||!Object.hasOwn(this.cooldowns,kind)||this.cooldowns[kind]>0)return false;
  this.cooldowns[kind]=this.skillCooldown(kind);
  for(const u of this.units){
   if(u.side!==0||u.hp<=0)continue;
   if(kind==='heal'){
    this.healUnit(u,u.maxHp*.22);
    if(this.fieldGrowth.healWard){u.stagger=0;applyFieldWard(this,u,1.5)}
   }else{
    u.boost=7;
    if(this.fieldGrowth.rallyWard)applyFieldWard(this,u,2.5);
   }
  }
  if(this.effects.length<75)this.effects.push({kind,x:240,y:this.height/2,life:1});
  return true;
 }
 retreat(){if(this.result)return false;this.result='retreat';this.phase='result';chapter5Clear(this);return true}
 checkResult(alive=null){
  if(!alive){
   alive=[0,0];
   for(const unit of this.units)if(unit.hp>0)alive[unit.side]++;
  }
  if(alive[0]+this.reserves[0].length===0)this.result='lose';
  else if(alive[1]+this.reserves[1].length===0)this.result='win';
  else if(this.time>=240)this.result='retreat';
  else if(this.time>70&&this.time-this.lastDamage>55){
   // A long rally order on the wider field can be active before either side takes damage.
   if(this.wideField&&this.units.some(unit=>unit.hp>0&&unit.walking&&((receivesRally(this,unit)&&!unit.rallyArrived)||effectiveSquadOrder(this,unit)))){
    this.lastRallyMovement=this.time;
   }
   if(this.time-(this.lastRallyMovement??-Infinity)>15)this.result='retreat';
  }
  if(this.result){this.phase='result';chapter5Clear(this)}
 }
 updateTargets(){
  this.spatial??=new FieldSpatial(this.width);
  this.spatial.rebuild(this.units);
  const centers=[{x:0,y:0,n:0},{x:0,y:0,n:0}];
  const bounds=centers.map(()=>({minX:Infinity,maxX:-Infinity,minY:Infinity,maxY:-Infinity}));
  const groups=[new Map(),new Map()];
  this.byId=new Map();
  this.woundedSide.fill(false);
  if(this.chapter5Enabled)this.guardCasters=[];
  for(const u of this.units){
   if(u.hp<=0)continue;
   this.byId.set(u.id,u);
   if(u.maxHp-u.hp>=8)this.woundedSide[u.side]=true;
   if(u.type===32&&!u.chapter5GuardCast)this.guardCasters?.push(u);
   const center=centers[u.side],box=bounds[u.side];
   center.x+=u.x;center.y+=u.y;center.n++;
   box.minX=Math.min(box.minX,u.x);box.maxX=Math.max(box.maxX,u.x);
   box.minY=Math.min(box.minY,u.y);box.maxY=Math.max(box.maxY,u.y);
   if(u.squad==null)continue;
   let group=groups[u.side].get(u.squad);
   if(!group)groups[u.side].set(u.squad,group={x:0,y:0,count:0});
   group.x+=u.x;group.y+=u.y;group.count++;
  }
  for(const c of centers)if(c.n){c.x/=c.n;c.y/=c.n}
  for(const side of groups)for(const group of side.values()){
   group.x/=group.count;group.y/=group.count;
  }
  [this.squadCenters,this.enemySquadCenters]=groups;
  for(const [slot,order]of this.squadOrders)if(order.kind==='escort'&&!this.squadCenters.has(order.targetSlot))this.squadOrders.delete(slot);
  if(!this.fullAssault)for(const [slot,order] of this.squadOrders){
   const center=this.squadCenters.get(slot);
   if(order.kind==='advance'&&center&&dist(center,order)<85)this.squadOrders.delete(slot);
  }
  this.centers=centers;
  for(const u of this.units){
   if(u.hp<=0)continue;
   const order=effectiveSquadOrder(this,u);
   const anchor=order?.kind==='escort'?this.squadCenters.get(order.targetSlot):order?.kind==='hold'||order?.kind==='intercept'?order:null;
   const existing=this.byId.get(u.targetId);
   if(existing?.hp>0&&(existing.x-u.x)**2+(existing.y-u.y)**2<=fieldAttackRange(this,u)**2)continue;
   const side=1-u.side,box=bounds[side],ref=anchor||u;
   const mx=Math.max(box.minX-ref.x,0,ref.x-box.maxX),my=Math.max(box.minY-ref.y,0,ref.y-box.maxY);
   const target=mx*mx+my*my<=384*384?this.spatial.nearestTarget(side,ref):null;
   u.targetId=target?.id??null;
   if(!target){
    let best=null,minD=Infinity;
    for(const group of groups[side].values()){
     const d=(group.x-u.x)**2+(group.y-u.y)**2;
     if(d<minD){minD=d;best=group}
    }
    u.advanceGoal=best||centers[side];
   }
  }
  if(treeHas(this.profile,'X23')){
   for(const u of this.units){
    if(u.side||u.hp<=0||UNITS[u.type].treeRole!=='flyingSword')continue;
    let leader=null;
    visitFieldNeighbors(this,0,u,130,(v,d2)=>{
     if(v.id<u.id&&v.targetId&&v.type===u.type&&d2<130*130&&(!leader||v.id<leader.id))leader=v;
    });
    const shared=leader&&this.byId.get(leader.targetId);
    if(shared?.hp>0&&shared.side!==u.side)u.targetId=shared.id;
   }
  }
 }
 // Fixed simulation ticks make combat outcomes independent of display frame pacing.
 advance(dt,rate=1){
  if(this.phase!=='battle'||!Number.isFinite(dt)||dt<=0||!Number.isFinite(rate)||rate<1||rate>3)return;
  this.frameRemainder=(this.frameRemainder||0)+Math.min(.1,dt)*rate;
  while(this.frameRemainder+1e-9>=1/60&&this.phase==='battle'){
   this.step(1/60);this.frameRemainder=Math.max(0,this.frameRemainder-1/60);
  }
 }
 actUnit(u,dt){
   if(u.hp<=0)return;
   const protectedFirearm=u.side===0&&(u.type===30||u.type===31)&&this.fieldGrowth.synergies.has('firearm')&&
    (u.qiUntil>this.time||(u.chapter5GuardUntil>this.time&&!u.chapter5GuardSpent));
   u.clock-=protectedFirearm?dt/.88:dt;
   if(u.flash>0)u.flash=Math.max(0,u.flash-dt);
   if(u.boost>0)u.boost=Math.max(0,u.boost-dt);
   if(u.stagger>0)u.stagger=Math.max(0,u.stagger-dt);
   if(u.stagger>0){u.walking=false;return}
   const order=effectiveSquadOrder(this,u);
   const post=order?.kind==='escort'?this.squadCenters.get(order.targetSlot):order;
   // A unit outside its assigned post must be able to disengage from enemies already in range.
   if(post&&order.kind!=='advance'&&dist(u,post)>(order.kind==='hold'?135:125)){
    u.orderState={escort:'护卫',hold:'守线',intercept:'绕行'}[order.kind];
    const point=enforceFieldBounds(this,{x:post.x+(u.id%5-2)*11+(order.kind==='escort'?26:0),y:post.y+(Math.floor(u.id/5)%5-2)*11});
    moveFieldUnit(this,u,point,dt,u.speed*(u.boost>0?1.2:1));
    return;
   }
   if((u.tacticalGoal||u.rescuerId!=null||u.rescueId!=null)&&tacticalMove(this,u,dt))return;
   if(this.rally&&!u.rallyArrived&&receivesRally(this,u)){
    const goal={x:this.rally.x+(u.id%5-2)*12,y:this.rally.y+(Math.floor(u.id/5)%5-2)*12};
    enforceFieldBounds(this,goal);
    if(dist(u,goal)<24)u.rallyArrived=true;
    else{moveFieldUnit(this,u,goal,dt,u.speed*(u.boost>0?1.2:1));return}
   }
   if(u.clock<=0&&(u.type===6||u.type===17||u.type===29)&&this.woundedSide[u.side]&&this.support(u))return;
   if(u.ammo===0){u.range=20;u.ranged=false;u.kind='melee'}
   let t=this.byId?.get(u.targetId);
   if(t?.hp<=0)t=null;
   const d=t?dist(u,t):Infinity,range=fieldAttackRange(this,u);
   const demolition=(u.type===9||UNITS[u.type].treeRole==='hammer')&&this.covers.find(c=>c.hp>0&&c.owner!==u.side&&c.material!=='stone'&&dist(u,c)<55);
   if(demolition&&u.clock<=0){
    const beforeCover=demolition.hp;
    demolition.hp=Math.max(0,demolition.hp-u.atk*1.7);u.clock=u.rate;u.walking=false;this.event('hit',u);
    this.pushHighlight({kind:'coverHit',coverId:demolition.id,x:demolition.x,y:demolition.y,hitY:demolition.y,fromSide:u.side,hp:demolition.hp,maxHp:demolition.maxHp,material:demolition.material,life:1.1,duration:1.1});
    if(beforeCover>0&&demolition.hp<=0){this.pushHighlight({kind:'coverBreak',x:demolition.x,y:demolition.y,material:demolition.material,life:.95,duration:.95});this.triggerShake(3,.14);this.pushAudio('shatter',1)}else this.pushAudio('block',.9);
    return;
   }
   if(t&&d<=range){u.walking=false;if(u.clock<=0){const delayed=chapter5Attack(this,u,t);if(!delayed)this.hit(u,t,1,{blast:u.type===7});if(u.type===7){visitFieldNeighbors(this,1-u.side,t,65,(v,d2)=>{if(v!==t&&d2<65*65)this.hit(u,v,.45)});this.pushHighlight({kind:'blast',x:t.x,y:t.y,radius:65,side:u.side,flame:false,life:.42,duration:.42});this.triggerShake(2,.1);this.pushAudio('blast',.9)}if(u.ammo>0)u.ammo--;u.clock=u.rate;u.lastAttack=this.time;u.attackTarget={x:t.x,y:t.y};if(!delayed&&this.effects.length<75)this.effects.push(attackVisual(u,t));}return}
   if(u.tactic==='ambush'){u.walking=false;return}
   u.orderState='';
   let goal=t||u.advanceGoal||this.centers?.[1-u.side]||{x:u.side?150:this.width-150,y:this.height/2};
   if(order){
    const spreadX=(u.id%5-2)*11,spreadY=(Math.floor(u.id/5)%5-2)*11;
    if(order.kind==='hold'){
     const post=enforceFieldBounds(this,{x:order.x+spreadX,y:order.y+spreadY});
     const awayFromPost=dist(u,order);
     const enemyNearPost=t&&dist(t,order)<=Math.max(175,range+55);
     u.orderState='守线';
     if(awayFromPost>135||!enemyNearPost){
      goal=post;
      if(dist(u,post)<18&&!enemyNearPost){u.walking=false;return}
     }else goal=t;
    }else if(order.kind==='advance'){
     u.orderState='突击';
     goal=order;
    }else if(order.kind==='intercept'){
     const post=enforceFieldBounds(this,{x:order.x+spreadX,y:order.y+spreadY});
     const awayFromPost=dist(u,order);
     const enemyNearPost=t&&dist(t,order)<=Math.max(210,range+70);
     if(awayFromPost>125){
      u.orderState='绕行';
      goal=post;
     }else{
      u.orderState='拦截';
      if(enemyNearPost)goal=t;
      else if(dist(u,post)<20){u.walking=false;return}
      else goal=post;
     }
    }else if(order.kind==='escort'){
     const vip=this.squadCenters.get(order.targetSlot);
     if(vip){
      u.orderState='护卫';
      const guardPoint=enforceFieldBounds(this,{x:vip.x+26+spreadX,y:vip.y+spreadY});
      const threatNearVip=t&&dist(t,vip)<=Math.max(195,range+60);
      if(dist(u,vip)>125||!threatNearVip){
       goal=guardPoint;
       if(dist(u,guardPoint)<22&&!threatNearVip){u.walking=false;return}
      }else goal=t;
     }
    }
   }else if(u.side===1&&this.enemyLanes?.get(u.id)?.waypoint){
    const rec=this.enemyLanes.get(u.id);
    if(dist(u,rec.waypoint)<95||(t&&d<185))rec.waypoint=null;
    else goal=rec.waypoint;
   }
   if(!t&&this.rally&&receivesRally(this,u))goal=this.rally;if(u.escortUntil>this.time){const ally=this.byId?.get(u.escortId);if(ally?.hp>0)goal=ally}if(u.waypoint){if(dist(u,u.waypoint)<22)u.waypoint=null;else goal=u.waypoint}
   const speed=u.speed*(u.escortUntil>this.time?1.6:1)*(u.boost>0?1.2:u.tactic==='charge'?1.15:1);moveFieldUnit(this,u,goal,dt,speed,t&&goal===t?range*.85:0);
 }
 step(dt){
  if(this.phase!=='battle'||!Number.isFinite(dt)||dt<=0)return;dt=Math.min(.1,dt);this.time+=dt;this.aiClock-=dt;this.reinforceClock-=dt;chapter5Tick(this,dt);
  for(const k in this.cooldowns)this.cooldowns[k]=Math.max(0,this.cooldowns[k]-dt);
  if(this.aiClock<=0){this.updateTargets();treeTick(this,.2);decideTactics(this);this.aiClock=.2}
  for(const u of this.units)this.actUnit(u,dt);
  const squadAlive=[new Map(),new Map()],fallenSquads=new Map(),alive=[0,0];
  let living=null;
  for(let i=0;i<this.units.length;i++){
   const u=this.units[i];
   if(u.hp>0){
    if(living)living.push(u);
    alive[u.side]++;
    if(u.squad!=null){
     const counts=squadAlive[u.side];
     counts.set(u.squad,(counts.get(u.squad)||0)+1);
    }
    continue;
   }
   living??=this.units.slice(0,i);
   this.dead[u.side]++;
   if(u.side===0&&Number.isInteger(u.squad))this.friendlySquadLosses.add(u.squad);
   this.pushHighlight({kind:'death',x:u.x,y:u.y,side:u.side,life:.42,duration:.42});
   if(u.squad!=null){
    const key=`${u.side}:${u.squad}`;
    const info=fallenSquads.get(key)||{count:0,x:0,y:0,side:u.side,slot:u.squad};
    info.count++;info.x+=u.x;info.y+=u.y;
    fallenSquads.set(key,info);
   }
  }
  if(living)this.units=living;
  for(const [side,groups] of squadAlive.entries()){
   for(const [slot,count] of groups){
    const key=`${side}:${slot}`;
    if(count>(this.squadPeaks.get(key)||0))this.squadPeaks.set(key,count);
   }
  }
  advanceObjectives(this,dt);
  for(const [key,info]of fallenSquads){
   const prev=this.squadLoss.get(key);
   this.squadLoss.set(key,{delta:(prev&&prev.until>this.time?prev.delta:0)+info.count,until:this.time+.65});
   if(!squadAlive[info.side].has(info.slot)&&(this.squadPeaks.get(key)||0)>=3){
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
  if(this.reinforceClock<=0){
   for(const side of [0,1]){
    const reserve=this.reserves[side].length;
    if(reserve)this.fill(side);
    alive[side]+=reserve-this.reserves[side].length;
   }
   this.reinforceClock=1;
  }
  this.checkResult(alive);
 }
 summary({tactics=false}={}){
  const living=[0,0],rows=new Map(),intactSquads=new Set();
  const recordSurvivor=unit=>{
   const row=rows.get(unit.type)??{type:unit.type,count:0,merc:0};
   row.count++;
   if(unit.merc)row.merc++;
   rows.set(unit.type,row);
  };
  for(const unit of this.units){
   if(unit.hp<=0)continue;
   living[unit.side]++;
   if(unit.side!==0)continue;
   recordSurvivor(unit);
   if(tactics&&Number.isInteger(unit.squad)&&unit.squad>=0&&unit.squad<9&&
      !this.friendlySquadLosses.has(unit.squad))intactSquads.add(unit.squad);
  }
  for(const unit of this.reserves[0])recordSurvivor(unit);
  const reserve=this.reserves.map(rear=>rear.length);
  const summary={result:this.result,time:this.time,active:living,reserve,dead:[...this.dead],initial:[...this.initial],survivors:[...rows.values()]};
  if(tactics){
   summary.survivalRate=this.initial[0]?(living[0]+reserve[0])/this.initial[0]:0;
   summary.controlledObjectives=this.objectives.filter(point=>point.owner===0).length;
   summary.zeroLossSquads=[...intactSquads].sort((a,b)=>a-b);
  }
  return summary;
 }
}
