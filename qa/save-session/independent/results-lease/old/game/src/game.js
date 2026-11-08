import {treeUnitAvailable,treeHas} from './tree-progression.js';
import {TREE_UNITS,TREE_MOTIONS,treeStats,treeSupplyRate,treeReward,treeGuard,treeDamage,treeTick,treeHealingTarget,treeHealAmount,treeAfterHeal,chapterForLevel} from './tree-battle.js';
import {nodeStatus,resourceBalance} from './progression.js';
import {aimMotion,civilizationLearned,civilizationMotions,civilizationName,civilizationStats,civilizationUnits} from './civilization-battle.js';
// Shared campaign data and a continuous, side-view battlefield simulation.
// Unit IDs 0–7 and save schema 1 remain stable for existing campaigns.
export const UNITS=[
 {name:'棍棒勇士',role:'近战 · 突击',cost:22,hp:145,atk:25,range:34,speed:105,rate:.9,cd:1.4,ability:'勇往直前'},
 {name:'投石手',role:'远程 · 输出',cost:36,hp:82,atk:19,range:260,speed:79,rate:1.1,cd:2.2,ability:'远程压制'},
 {name:'木盾卫',role:'防御 · 护阵',cost:45,hp:250,atk:17,range:36,speed:68,rate:1.05,cd:2.8,ability:'远程伤害降低 25%'},
 {name:'修仙兵',role:'修仙 · 灵力',cost:64,hp:115,atk:32,range:290,speed:92,rate:1.1,cd:4,ability:'灵力穿透部分掩体'},
 {name:'科技兵',role:'科技 · 火力',cost:64,hp:105,atk:17,range:310,speed:84,rate:.48,cd:4,ability:'高速连射'},
 {name:'斥候',role:'机动 · 切后排',cost:42,hp:100,atk:22,range:30,speed:145,rate:.8,cd:3,ability:'对远程兵伤害提高 35%',unlock:2},
 {name:'灵医',role:'修仙 · 治疗',cost:70,hp:95,atk:12,range:205,speed:85,rate:1.35,cd:5,ability:'治疗附近受伤友军',branch:'cultivation',unlock:3},
 {name:'爆破兵',role:'科技 · 范围',cost:76,hp:100,atk:29,range:245,speed:72,rate:1.8,cd:5,ability:'攻击对周围敌军造成溅射',branch:'technology',unlock:3},
 ...civilizationUnits, ...TREE_UNITS
];
const names=['山口前哨','土路遭遇','穿过荒草','山村守望','木盾阵地','补给争夺','侧翼突袭','石桥争夺','勇士来袭','夺回山口'];
const patterns=[[0,0,1],[0,1,0,2],[0,1,2,5],[2,0,1,5],[1,0,2,1,5],[0,5,2,1,2],[5,1,0,5,2],[2,1,5,0,2],[1,2,5,1,0],[2,5,1,0,2,5,1]];
const desc=['熟悉战场和基础兵种','投石手加入战斗','斥候开始穿插','守住村落两翼','木盾与投石手协同','混合兵种争夺补给','快速敌军从多方向推进','木盾阵列守护石桥','敌方勇士集结','敌军集结，击破山口营地'];
export const LEVELS=names.map((name,i)=>({id:i+1,name,base:380+i*52,interval:4.7-i*.16,enemyScale:.68+i*.06,pattern:patterns[i],gold:55+i*13,xp:30+i*8,desc:desc[i]}));
export function fresh(){return {schema:1,revision:0,gold:160,xp:0,cleared:[],wins:Array(10).fill(0),upgrades:[0,0,0],tech:0,items:{medkit:2,crate:1},lastBattle:null,updated:Date.now()}}
export function unitAvailable(p,i){
 if(!Number.isInteger(i)||i<0||i>=UNITS.length)return false;
 if(p.tree||i>=14)return treeUnitAvailable(p,i);
 const u=UNITS[i],progress=p.cleared?.length||0;
 if(u.unlock&&progress<u.unlock)return false;
 if(u.requires)return nodeStatus(p,u.requires).state==='learned';
 const branch=u.branch||(i===3?'cultivation':i===4?'technology':null);
 return !branch||nodeStatus(p,branch==='technology'?'firearms':'cultivation').state==='learned';
}
// 'fusion' is the legacy storage value for knowing both independent disciplines.
export function learnBranch(p,key){if(!['cultivation','technology'].includes(key)||p.gold<100||p.branch===key||p.branch==='fusion')return false;p.gold-=100;p.branch=!p.branch||p.branch==='none'?key:'fusion';return true}
export function unitDisplayName(p,type){return civilizationName(civilizationLearned(p),type,UNITS[type]?.name)}
export function rank(p){return 1+Math.floor((p.xp||0)/120)}
export function unlocked(p){return Math.min(10,p.cleared.length+1)}
export function upgradeCost(p,i){return 65+(p.upgrades[i]||0)*45}
export function upgrade(p,i){if(!Number.isInteger(i)||i<0||i>2)return false;const cost=upgradeCost(p,i);if(p.upgrades[i]>=10||p.gold<cost)return false;p.gold-=cost;p.upgrades[i]++;return true}
export function reward(p,b){
 if(!b.result||b.claimed||p.lastBattle===b.id)return null;
 b.claimed=true;p.lastBattle=b.id;
 for(const key of ['medkit','crate'])p.items[key]=Math.max(0,p.items[key]-(b.usedItems?.[key]||0));
 const level=LEVELS[b.level-1],first=!p.cleared.includes(b.level),win=b.result==='win';
 const gold=win?level.gold+(first?40:0):12,xp=win?level.xp:8;
 const learned=civilizationLearned(b.profile||p);
 const treeBonus=p.tree&&win?treeReward(p,b.level,first):{materials:0,spirit:0};
 const materials=win?10+b.level*2+(first?12:0)+(first&&learned.has('P18')?5:0)+treeBonus.materials:0;
 const spirit=treeBonus.spirit+(win&&learned.has('S22')?2+Math.floor(b.level/3):0);
 p.gold+=gold;p.xp+=xp;
 p.materials=Math.min(1e9,resourceBalance(p.materials)+materials);
 p.spirit=Math.min(1e9,resourceBalance(p.spirit)+spirit);
 let item=null;
 if(win){
  p.wins[b.level-1]++;
  if(first){p.cleared.push(b.level);p.cleared.sort((a,b)=>a-b)}
  item=p.wins[b.level-1]%2===0?'crate':'medkit';p.items[item]++;
 }
 return {gold,xp,materials,spirit,first:first&&win,item,win};
}
export const COVER_REDUCTION=.6;
// Concentrated tuning values: seconds, world units and multipliers.
export const TACTICS=Object.freeze({threatRange:260,retreatHp:.65,coverSearch:180,retreatTime:3,retreatCooldown:12,groupRadius:105,formationSeparation:42,rallyTime:1.2,shoutTime:.7,chargeTime:2.4,chargeCooldown:15,chargeSpeed:1.4,chargeDamage:1.2,shieldCounter:.7});
export const WORLD_WIDTH=1800,WORLD_HEIGHT=400;
// Animation timings only: unit damage, range, movement and attack rates above
// are unchanged. Every ranged attack has a visible, bounded flight time.
export const ATTACK_MOTIONS=Object.freeze([
 Object.freeze({kind:'club',windup:.10,duration:.34}),
 Object.freeze({kind:'throw',windup:.12,duration:.42,speed:520,minFlight:.12,maxFlight:.62,arc:62}),
 Object.freeze({kind:'shield',windup:.10,duration:.36}),
 Object.freeze({kind:'spirit',windup:.10,duration:.34,speed:720,minFlight:.10,maxFlight:.48,arc:8}),
 Object.freeze({kind:'shot',windup:.035,duration:.19,speed:1500,minFlight:.07,maxFlight:.25,arc:0}),
 Object.freeze({kind:'stab',windup:.07,duration:.25}),
 Object.freeze({kind:'spirit',windup:.12,duration:.44,speed:620,minFlight:.10,maxFlight:.38,arc:18}),
 Object.freeze({kind:'bomb',windup:.16,duration:.50,speed:440,minFlight:.14,maxFlight:.68,arc:76}),
 ...civilizationMotions.map(Object.freeze),...TREE_MOTIONS.map(Object.freeze)
]);
export const COVER_GEOMETRY=Object.freeze({halfLength:30,clearance:40,holdOffset:42,holdTime:2});
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// Angle is the cover normal: zero blocks horizontal fire, PI/2 vertical fire.
// A hit must cross the finite segment between the shooter and the protected
// soldier, rather than merely putting both on different projected sides.
export function coverBlocks(cover,from,to){
 if(!cover||cover.hp<=0)return false;
 const nx=Math.cos(cover.angle||0),ny=Math.sin(cover.angle||0),dx=to.x-from.x,dy=to.y-from.y,den=dx*nx+dy*ny;
 if(Math.abs(den)<1e-7)return false;
 const t=((cover.x-from.x)*nx+(cover.y-from.y)*ny)/den;
 if(t<=1e-7||t>=1-1e-7)return false;
 const x=from.x+dx*t-cover.x,y=from.y+dy*t-cover.y;
 return Math.abs(-x*ny+y*nx)<=COVER_GEOMETRY.halfLength+1e-7;
}
const segmentDistance=(a,b,p)=>{
 const dx=b.x-a.x,dy=b.y-a.y,length=dx*dx+dy*dy,t=length?clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/length,0,1):0;
 return Math.hypot(a.x+dx*t-p.x,a.y+dy*t-p.y);
};
const layouts=[
 [[480,100],[620,285],[970,165],[1200,310],[1370,75]],
 [[420,250],[650,90],[850,300],[1120,115],[1370,260]],
 [[500,200],[740,75],[880,300],[1080,200],[1310,95]],
 [[430,90],[590,310],[890,200],[1190,75],[1360,290]]
];
const EMPTY_RESEARCH=new Set();
const distanceBetween=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const isSpearBraced=(target,attacker,nodes,units)=>{
 if(target.type!==10||target.walking||!nodes.has('S07'))return false;
 const together=nodes.has('N05')&&units.some(u=>u!==target&&u.type===10&&u.side===target.side&&u.hp>0&&!u.walking&&distanceBetween(u,target)<=65);
 return (attacker.x-target.x)*(target.side?-1:1)>=distanceBetween(attacker,target)*(together?.18:.55);
};
let uid=0;
export class Battle {
 constructor(level,p,id=globalThis.crypto?.randomUUID?.()||String(Date.now()),options={}){
  this.id=id;this.level=clamp(Math.trunc(level)||1,1,10);this.profile=structuredClone(p);this.time=0;this.supply=100;
  this.research=civilizationLearned(this.profile);this.unitDefinitions=UNITS;this.chapter=chapterForLevel(this.level);
  this.playerCoverName=(this.research.has('S17')||treeHas(p,'B06'))?'低石堆':'木掩体';
  this.rations=Number(this.research.has('P17')&&!p.cleared?.includes(this.level))+Number(this.research.has('S20'))+Number(treeHas(p,'B04'));
  this.spentSpears=[];
  this.maxBase=[650,LEVELS[this.level-1].base];this.base=[...this.maxBase];this.units=[];this.effects=[];this.events=[];this.projectiles=[];this.pendingAttacks=[];this.attackId=0;this.cooldowns=UNITS.map(()=>0);
  this.seed=Number.isInteger(options.seed)?options.seed>>>0:Math.floor(Math.random()*4294967296);
  let state=this.seed;const random=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  this.covers=layouts[(this.level-1)%layouts.length].map(([x,y],id)=>({x:x+Math.round((random()-.5)*16),y:y+Math.round((random()-.5)*16),id,hp:120,maxHp:120,angle:0,owner:'neutral'}));
  this.rally=null;this.enemiesPrepared=false;this.nextCoverId=5;
  this.enemyClock=3;this.enemyIndex=0;this.result=null;this.paused=false;this.claimed=false;this.kills=0;this.itemCooldown=0;this.usedItems={medkit:0,crate:0};
 }
 spawn(type,side=0,y=200,free=false){
  const c=UNITS[type];if(!c||![0,1].includes(side)||!Number.isFinite(y)||this.result||this.paused)return false;
  if(this.units.filter(u=>u.side===side&&u.hp>0).length>=24)return false;
  if(!side&&(!unitAvailable(this.profile,type)||(Array.isArray(this.profile.loadout)&&!this.profile.loadout.slice(0,3).includes(type))))return false;
  if(!side&&!free&&(this.cooldowns[type]>0||this.supply<c.cost))return false;
  if(!side&&!free){this.supply-=c.cost;this.cooldowns[type]=c.cd}
  const upgradeIndex=c.upgrade??(type<3?type:type===3||type===6?1:type===4||type===7?2:0);
  const scale=side?LEVELS[this.level-1].enemyScale:1+(this.profile.upgrades[upgradeIndex]||0)*.14+(rank(this.profile)-1)*.025;
  const nodes=side?EMPTY_RESEARCH:this.research;
  const stats=side?civilizationStats(c,type,nodes):treeStats(this.profile,c,civilizationStats(c,type,nodes));
  const guardMax=type===2?100*(nodes.has('P06')?1.12:1)+(nodes.has('S15')?18:0):treeGuard(c,side?{}:this.profile);
  this.units.push({
   id:uid++,type,side,x:side?1700:100,y:clamp(y,35,365),hp:stats.hp*scale,maxHp:stats.hp*scale,atk:stats.atk*scale,
   stats,weaponTier:!side&&nodes.has('N01')?2:!side&&nodes.has('S01')?1:0,guardMax,guard:guardMax,ammo:type===11?4:0,spearsRecovered:0,poise:0,stagger:0,
   clock:.1,flash:0,walking:true,action:null,attackTimer:0,attackDuration:0,tactic:'advance',tacticTimer:0,tacticCooldown:0,
   retreatCooldown:0,waypoint:!side&&!free&&this.rally?{...this.rally}:null
  });return true;
 }
 // Call during deployment so the enemy formation is visible before combat.
 prepareEnemies(){if(this.enemiesPrepared||this.result)return false;this.enemiesPrepared=true;const wasPaused=this.paused;this.paused=false;const l=LEVELS[this.level-1];for(let i=0;i<Math.min(3,1+Math.floor(this.level/4));i++){this.spawn(l.pattern[i],1,[115,285,200][i]);const u=this.units.at(-1);if(u&&u.side===1)u.x=1450+i*80}this.paused=wasPaused;return true}
 // Validation is read-only: previews use the same checks as committed changes.
 validateCover(x,y,angle=0,ignoreId=null,{checkLimit=true,checkPhase=true}={}){
  const fail=(code,reason)=>({ok:false,code,reason});
  if(checkPhase&&(this.time>0||this.result))return fail('locked','战斗开始后不能调整掩体');
  if(![x,y,angle].every(Number.isFinite))return fail('invalid','位置无效，请重新选择');
  if(x<COVER_PLACEMENT.minX)return fail('spawn','出生通路不能放置掩体');
  if(x>COVER_PLACEMENT.maxX||y<COVER_PLACEMENT.minY||y>COVER_PLACEMENT.maxY)return fail('region','请在蓝色的己方区域内放置');
  if(checkLimit&&ignoreId===null&&this.covers.filter(c=>c.owner==='player').length>=COVER_PLACEMENT.limit)return fail('limit','最多 3 处掩体，可点已有掩体调整');
  const others=this.covers.filter(c=>c.id!==ignoreId&&c.hp>0);
  if(others.some(c=>Math.hypot(c.x-x,c.y-y)<COVER_PLACEMENT.spacing))return fail('overlap','离其他掩体太近，请留出通行间距');
  if(!hasOpenCoverRoute([...others,{x,y,hp:120}]))return fail('route','会堵住全部通路，请换一个位置');
  return {ok:true,code:'valid',reason:'位置可用，确认后才会生效'};
 }
 canPlaceCover(x,y,angle=0,ignoreId=null){return this.validateCover(x,y,angle,ignoreId,{checkLimit:false,checkPhase:false}).ok}
 placeCover(x,y,angle=0){if(!this.validateCover(x,y,angle).ok)return false;const stone=this.research.has('S17')||treeHas(this.profile,'B06'),hp=stone?155:120;const c={id:this.nextCoverId++,x,y,angle,owner:'player',material:stone?'stone':'wood',hp,maxHp:hp};this.covers.push(c);return c}
 moveCover(id,x,y,angle=0){const c=this.covers.find(c=>c.id===id&&c.owner==='player');if(!c||!this.validateCover(x,y,angle,id).ok)return false;Object.assign(c,{x,y,angle});return true}
 removeCover(id){const i=this.covers.findIndex(c=>c.id===id&&c.owner==='player');if(i<0||this.time>0||this.result)return false;this.covers.splice(i,1);return true}
 setRally(x,y){if(this.result||!Number.isFinite(x)||!Number.isFinite(y)||x<100||x>900||y<35||y>365)return false;this.rally={x,y};return true}
 initial(type,y=200){return this.spawn(type,0,y,true)}
 useItem(type){if(!['medkit','crate'].includes(type)||this.result||this.paused||this.itemCooldown>0||this.profile.items[type]-this.usedItems[type]<=0)return false;this.usedItems[type]++;this.itemCooldown=5;if(type==='medkit'){this.base[0]=Math.min(this.maxBase[0],this.base[0]+140);this.units.filter(u=>!u.side).forEach(u=>u.hp=Math.min(u.maxHp,u.hp+70))}else this.supply=Math.min(160,this.supply+65);return true}
 damage(attacker,target,multiplier=1){
  if(!target||target.hp<=0)return {damage:0,absorbed:0,broken:false};
  const nodes=attacker.side?EMPTY_RESEARCH:this.research,targetNodes=target.side?EMPTY_RESEARCH:this.research;
  const ranged=attacker.ranged??UNITS[attacker.type].range>60;
  const shield=target.guardMax>0&&target.guard>0;
  let damage=attacker.atk*multiplier,absorbed=0,cover=null;
  if(attacker.tactic==='charge'){
   damage*=TACTICS.chargeDamage;
   if(shield){damage*=TACTICS.shieldCounter;this.event('counter',target)}
   if(target.type===10){
    const braced=isSpearBraced(target,attacker,targetNodes,this.units);
    if(braced){damage*=.8;this.event('brace',target)}
    const dx=target.x-attacker.x,dy=target.y-attacker.y;
    this.moveUnit(target,target.x+dx,target.y+dy,1,braced?8:10);
   }
  }
  if(attacker.type===5&&UNITS[target.type].range>60)damage*=1.35;
  if(attacker.type===13&&nodes.has('N08')&&target.type===2)damage*=1.12;
  if(shield&&ranged){
   const extra=attacker.type===12&&nodes.has('S13')&&target.lastSling&&target.lastSling.id!==attacker.id&&this.time-target.lastSling.time<=2?8:0;
   const blocked=Math.min(target.guard,damage*.25);
   target.guard=Math.max(0,target.guard-blocked-extra);damage-=blocked;
   if(attacker.type===12&&nodes.has('S13'))target.lastSling=extra?null:{id:attacker.id,time:this.time};
  }
  if(ranged&&!attacker.high)cover=this.covers.find(c=>distanceBetween(c,target)<50&&coverBlocks(c,attacker,target));
  if(cover){
   const reduction=(cover.material==='stone'?.72:COVER_REDUCTION)*(attacker.type===3?.5:1);
   absorbed=Math.min(cover.hp,damage*reduction);cover.hp-=absorbed;damage-=absorbed;
  }
  if(cover&&target.tactic==='cover'&&[1,12].includes(attacker.type)&&targetNodes.has('P07'))damage*=.95;
  if(!ranged&&target.type!==2&&targetNodes.has('P05'))damage*=.96;
  if(ranged&&targetNodes.has('S14')&&(attacker.x-target.x)*(target.side?-1:1)<distanceBetween(attacker,target)*.55)damage*=.94;
  if(target.stableUntil>this.time)damage*=.85;
  if(attacker.ambush)damage*=1.12;
  let poise=attacker.type===8&&nodes.has('S03')?8:0;
  if(!ranged&&nodes.has('P04')){
   const hit=target.lastMelee;
   if(hit&&hit.id!==attacker.id&&this.time-hit.time<=2&&(target.comboReady??0)<=this.time){
    poise+=10;target.comboReady=this.time+8;
   }
   target.lastMelee={id:attacker.id,time:this.time};
  }
  if(poise){
   target.poise=(target.poise??0)+poise;
   if(target.poise>=10){
    target.stagger=Math.max(target.stagger,attacker.type===8?.3:.23);target.poise=0;this.event('stagger',target);
   }
  }
  if(shield&&attacker.tactic==='charge'&&[8,9,10].includes(attacker.type)){
   const source=this.units.find(u=>u.id===attacker.id&&u.hp>0);
   if(source)source.stagger=Math.max(source.stagger,.24*(nodes.has('S04')?.85:1));
  }
  damage=treeDamage(this,attacker,target,damage);
  target.lastThreat=this.time;target.hp-=damage;target.flash=.1;
  this.impact('impact',attacker,target.x,target.y,{damage:Math.round(damage),covered:absorbed>0,absorbed,broken:!!cover&&cover.hp<=0,coverId:cover?.id??null,coverX:cover?.x,coverY:cover?.y});
  return {damage,absorbed,broken:!!cover&&cover.hp<=0};
 }
 // Render only local feedback here, never a source-to-target beam. Projectile
 // positions and height are simulation-owned so pause/2x cannot desync a hit.
 impact(kind,source,x,y,details={}){
  const totalLife=kind==='blast'?.36:kind==='heal'?.42:.22;
  this.effects.push({kind,actionKind:kind==='heal'?'heal':ATTACK_MOTIONS[source.type].kind,x,y,toX:x,toY:y,fromX:source.x,fromY:source.y,life:totalLife,totalLife,side:source.side,type:source.type,...details});
 }
 startAttack(u,target=null,{heal=false,targetBase=1-u.side,cover=false}={}){
  if(this.result||this.paused||u.hp<=0||!this.units.includes(u))return false;
  if(cover){if(!target||target.hp<=0||!this.covers.includes(target)||target.owner==='player'||u.side)return false}
  else if(target){if(target.hp<=0||!this.units.includes(target)||(heal?target.side!==u.side:target.side===u.side))return false}
  else if(heal||![0,1].includes(targetBase)||targetBase===u.side||this.base[targetBase]<=0)return false;
  const nodes=u.side?EMPTY_RESEARCH:this.research;
  const covered=target&&!cover&&u.type===1&&nodes.has('P14')&&this.covers.some(c=>distanceBetween(c,target)<50&&coverBlocks(c,u,target));
  const motion=aimMotion(ATTACK_MOTIONS[u.type],u.type,nodes,{cover:covered,moving:target?.walking&&!cover,empty:u.ammo===0,first:!u.hasAttacked});
  const toX=target?target.x:targetBase?1730:70,toY=target?target.y:200;
  const action={id:this.attackId++,kind:heal?'heal':motion.kind,elapsed:0,duration:motion.duration,windup:motion.windup,phase:'windup',startedAt:this.time,toX,toY,targetId:target&&!cover?target.id:null,targetBase:target?null:targetBase,targetCover:cover?target.id:null};
  u.action=action;u.attackTimer=motion.duration;u.attackDuration=motion.duration;u.hasAttacked=true;
  const source={id:u.id,type:u.type,side:u.side,atk:u.atk,tactic:u.tactic,x:u.x,y:u.y,ranged:!!motion.speed,high:motion.high,ambush:!!u.ambushReady};
  if(u.type===11&&!motion.speed)source.atk*=.62;
  u.ambushReady=false;
  this.pendingAttacks.push({id:action.id,kind:action.kind,sourceId:u.id,source,targetId:action.targetId,targetBase:action.targetBase,targetCover:action.targetCover,heal,healAmount:heal?(u.type===6?25*(u.maxHp/UNITS[6].hp):treeHealAmount(this,u)):0,releaseAt:this.time+motion.windup,motion});
  return action;
 }
 attackRange(u){return u.type===11&&!u.ammo?34:u.stats.range}
 resolveAttack(attack,target,x,y){
  const source=attack.source;
  if(attack.targetCover!==null){
   const extra=source.type===9&&this.research.has('N04')&&!this.demolitionUsed?35:0;
   if(extra)this.demolitionUsed=true;
   if(source.type===8){
    const axe=this.units.find(u=>u.id===source.id);
    if(axe)axe.axeCoverHits=(axe.axeCoverHits??0)+1;
   }
   const damage=source.atk*((source.type===9||UNITS[source.type].treeRole==='hammer')?1.7:1.25)+extra;
   target.hp=Math.max(0,target.hp-damage);this.impact('impact',source,x,y,{damage:Math.round(damage),broken:target.hp===0});
  }else if(attack.heal){
   const healed=Math.min(Math.max(0,target.maxHp-target.hp),attack.healAmount);
   if(healed>0){treeAfterHeal(this,source,target);target.hp+=healed;target.healFlash=.18;this.impact('heal',source,x,y,{heal:Math.round(healed)})}
  }else if(target){
   this.damage(source,target);
   if(source.type===7){
    this.impact('blast',source,x,y,{radius:65});
    for(const v of this.units)if(v!==target&&v.side!==source.side&&v.hp>0&&Math.hypot(v.x-x,v.y-y)<=65)this.damage(source,v,.45);
   }
  }else{
   // Base attacks have always used raw attack, without unit/cover bonuses.
   this.base[attack.targetBase]=Math.max(0,this.base[attack.targetBase]-source.atk);
   this.impact(source.type===7?'blast':'impact',source,x,y,{damage:Math.round(source.atk),targetBase:attack.targetBase});
  }
 }
 updateCombat(){
  const live=new Map(this.units.filter(u=>u.hp>0).map(u=>[u.id,u]));
  const targetFor=a=>a.targetCover!==null?this.covers.find(c=>c.id===a.targetCover):a.targetId===null?null:live.get(a.targetId);
  const valid=(a,target)=>{
   if(a.targetCover!==null)return target?.hp>0;
   if(a.targetId===null)return this.base[a.targetBase]>0;
   return !!target&&target.hp>0&&(a.heal?target.side===a.source.side:target.side!==a.source.side);
  };
  for(const u of this.units){
   const a=u.action;if(!a)continue;
   a.elapsed=Math.min(a.duration,Math.max(0,this.time-a.startedAt));u.attackTimer=Math.max(0,a.duration-a.elapsed);
   const target=a.targetId===null?null:live.get(a.targetId);if(target){a.toX=target.x;a.toY=target.y}
   a.phase=a.elapsed<a.windup?'windup':a.elapsed<a.windup+.07?'release':'recover';
   if(u.attackTimer<=1e-9){u.action=null;u.attackTimer=0}
  }
  const waiting=[];
  for(const attack of this.pendingAttacks){
   const source=live.get(attack.sourceId),target=targetFor(attack);
   if(!source||source.hp<=0||!valid(attack,target))continue;
   if(this.time+1e-9<attack.releaseAt){waiting.push(attack);continue}
   const toX=target?target.x:attack.targetBase?1730:70,toY=target?target.y:200;
   attack.source.x=source.x;attack.source.y=source.y;
   if(!attack.motion.speed){
    // A club/shield/dagger cannot strike a unit that escaped during windup.
    if(Math.hypot(toX-source.x,toY-source.y)<=this.attackRange(source)+(target?0:30)+.01)this.resolveAttack(attack,target,toX,toY);
    continue;
   }
   const duration=clamp(Math.hypot(toX-source.x,toY-source.y)/attack.motion.speed,attack.motion.minFlight,attack.motion.maxFlight);
   if(attack.kind==='spear'){if(!source.ammo)continue;source.ammo--}
   this.projectiles.push({...attack,type:attack.source.type,side:attack.source.side,fromX:source.x,fromY:source.y,toX,toY,x:source.x,y:source.y,z:0,progress:0,elapsed:0,age:0,duration,arc:attack.motion.arc,start:{x:source.x,y:source.y},end:{x:toX,y:toY},launchedAt:attack.releaseAt});
  }
  this.pendingAttacks=waiting;
  const flying=[];
  for(const shot of this.projectiles){
   const target=targetFor(shot);
   if(!valid(shot,target)){this.dropSpear(shot,shot.x,shot.y);this.impact('miss',shot.source,shot.x,shot.y);continue}
   // Follow a moving target with a fixed arrival deadline. No endless chase,
   // retargeting to another unit, or resurrection of a removed target.
   if(target){shot.toX=target.x;shot.toY=target.y;shot.end.x=target.x;shot.end.y=target.y}
   shot.elapsed=shot.age=Math.max(0,this.time-shot.launchedAt);shot.progress=clamp(shot.elapsed/shot.duration,0,1);
   const lead=shot.motion.lead&&target?Math.sin(Math.PI*shot.progress)*target.stats.speed*.12:0;
   shot.x=shot.fromX+(shot.toX-shot.fromX)*shot.progress+(target?.headingX??0)*lead;
   shot.y=shot.fromY+(shot.toY-shot.fromY)*shot.progress+(target?.headingY??0)*lead;shot.z=4*shot.arc*shot.progress*(1-shot.progress);
   if(shot.elapsed+1e-9>=shot.duration){
    this.dropSpear(shot,shot.toX,shot.toY);this.resolveAttack(shot,target,shot.toX,shot.toY);
   }
   else flying.push(shot);
  }
  this.projectiles=flying;
 }
 dropSpear(shot,x,y){
  if(shot.kind==='spear'&&!shot.side&&this.research.has('S09')){
   this.spentSpears.push({x,y});if(this.spentSpears.length>48)this.spentSpears.shift();
  }
 }
 event(kind,u){this.events.push({kind,unitId:u.id,side:u.side,x:u.x,y:u.y,life:1.2});if(this.events.length>40)this.events.shift()}
 findRetreat(u,threat){
  const rear=u.side?1:-1,currentDistance=Math.hypot(u.x-threat.x,u.y-threat.y),candidates=[];
  for(const cover of this.covers){
   if(cover.hp<=0||Math.hypot(cover.x-u.x,cover.y-u.y)>TACTICS.coverSearch||(cover.x-u.x)*rear<=8)continue;
   const nx=Math.cos(cover.angle||0),ny=Math.sin(cover.angle||0);
   for(const sign of [-1,1]){
    const point={x:cover.x+nx*sign*COVER_GEOMETRY.holdOffset,y:cover.y+ny*sign*COVER_GEOMETRY.holdOffset};
    if(point.x<35||point.x>1765||point.y<35||point.y>365||(point.x-u.x)*rear<=8||Math.hypot(point.x-threat.x,point.y-threat.y)<=currentDistance+8||!coverBlocks(cover,threat,point))continue;
    if(this.covers.some(c=>c!==cover&&c.hp>0&&Math.hypot(point.x-c.x,point.y-c.y)<COVER_GEOMETRY.clearance))continue;
    candidates.push({cover,point,distance:Math.hypot(point.x-u.x,point.y-u.y)});
   }
  }
  return candidates.sort((a,b)=>a.distance-b.distance)[0]||null;
 }
 leaveCover(u){
  if(u.tactic==='cover'&&!u.side&&u.type===10&&this.research.has('S18')&&this.covers.some(c=>c.id===u.coverId&&c.material==='stone'))u.ambushReady=true;
  u.tactic='advance';u.retreatPoint=null;u.coverId=null;u.coverThreatId=null;u.avoidCoverId=null}
 // All movement modes share this bounded local avoidance. The persistent turn
 // direction carries a soldier around an obstacle instead of oscillating on
 // its front edge; swept clearance prevents stepping through it at 2x speed.
 moveUnit(u,tx,ty,dt,speed,arrival=0){
  const obstacles=this.covers.filter(c=>c.hp>0),radius=COVER_GEOMETRY.clearance;
  for(const c of obstacles){const dx=u.x-c.x,dy=u.y-c.y,d=Math.hypot(dx,dy);if(d<radius-.001){const angle=d?Math.atan2(dy,dx):Math.atan2(u.y-ty,u.x-tx);u.x=clamp(c.x+Math.cos(angle)*(radius+.1),35,1765);u.y=clamp(c.y+Math.sin(angle)*(radius+.1),35,365)}}
  const distance=Math.hypot(tx-u.x,ty-u.y);
  if(distance-arrival<=1e-8||speed*dt<=1e-8){u.walking=false;return}
  const goal={x:tx,y:ty};let waypoint=goal;
  const blocking=obstacles.filter(c=>segmentDistance(u,goal,c)<radius-.01).sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
  if(blocking){
   const c=blocking,dx=u.x-c.x,dy=u.y-c.y,d=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
   if(u.avoidCoverId!==c.id){
    const cross=dx*(ty-c.y)-dy*(tx-c.x);u.avoidCoverId=c.id;u.avoidSide=Math.abs(cross)>1e-7?Math.sign(cross):(u.id%2?1:-1);
    const trialY=c.y+Math.sin(angle+u.avoidSide*Math.PI/2)*(radius+6);if(trialY<35||trialY>365)u.avoidSide*=-1;
   }
   const turn=d>radius+6?Math.acos((radius+4)/d):.36;
   if(!u.side&&this.research.has('S19'))speed*=1.02;
   waypoint={x:c.x+Math.cos(angle+u.avoidSide*turn)*(radius+4),y:c.y+Math.sin(angle+u.avoidSide*turn)*(radius+4)};
  }else u.avoidCoverId=null;
  const dx=waypoint.x-u.x,dy=waypoint.y-u.y,d=Math.hypot(dx,dy);
  if(!u.side&&this.research.has('P10')&&u.headingX*dx+u.headingY*dy<0)speed*=1.12;
  const step=Math.min(speed*dt,Math.max(0,distance-arrival),d);
  if(d<1e-8){u.walking=false;return}
  const next={x:clamp(u.x+dx/d*step,35,1765),y:clamp(u.y+dy/d*step,35,365)};
  // Clamp an exceptional near-tangent step to the first safe part of its sweep.
  let fraction=1;
  for(const c of obstacles)if(segmentDistance(u,next,c)<radius-.001){let lo=0,hi=fraction;for(let i=0;i<10;i++){const mid=(lo+hi)/2,p={x:u.x+(next.x-u.x)*mid,y:u.y+(next.y-u.y)*mid};if(segmentDistance(u,p,c)<radius-.001)hi=mid;else lo=mid}fraction=lo}
  const moved=Math.hypot(next.x-u.x,next.y-u.y)*fraction;u.x+=(next.x-u.x)*fraction;u.y+=(next.y-u.y)*fraction;u.walking=moved>1e-5;if(u.walking){u.headingX=dx/d;u.headingY=dy/d}
 }
 updateTactics(dt){
  for(const e of this.events)e.life-=dt;this.events=this.events.filter(e=>e.life>0);
  const live=this.units.filter(u=>u.hp>0);
  for(const u of live){
   u.tacticCooldown=Math.max(0,u.tacticCooldown-dt);u.retreatCooldown=Math.max(0,u.retreatCooldown-dt);
   if(u.tactic!=='advance')u.tacticTimer-=dt;
   if(u.tactic==='rally'&&u.tacticTimer<=0){const group=live.filter(v=>v.rallyGroup===u.rallyGroup&&(v.tactic==='rally'||v.tactic==='shout')&&Math.hypot(v.x-u.rallyCenter.x,v.y-u.rallyCenter.y)<=TACTICS.groupRadius*1.2);if(group.length>=3){u.tactic='shout';u.tacticTimer=TACTICS.shoutTime;this.event('shout',u)}else{u.tactic='advance';u.rallyPoint=null}}
   else if(u.tactic==='shout'&&u.tacticTimer<=0){u.tactic='charge';u.tacticTimer=TACTICS.chargeTime;this.event('charge',u)}
   else if((u.tactic==='charge'||u.tactic==='retreat'||u.tactic==='cover')&&u.tacticTimer<=0)this.leaveCover(u);
   if(u.tactic==='retreat'||u.tactic==='cover'){
    const cover=this.covers.find(c=>c.id===u.coverId&&c.hp>0),threat=live.find(v=>v.id===u.coverThreatId&&v.hp>0);
    if(!cover||!threat||!u.retreatPoint||!coverBlocks(cover,threat,u.retreatPoint))this.leaveCover(u);
    else if(u.tactic==='retreat'&&Math.hypot(u.x-u.retreatPoint.x,u.y-u.retreatPoint.y)<5){u.tactic='cover';u.tacticTimer=COVER_GEOMETRY.holdTime;this.event('cover',u)}
   }
   if(!u.side&&u.tactic==='cover'&&this.rations&&!u.rationUsed&&u.hp<u.maxHp*.65){
    this.rations--;u.rationUsed=true;u.hp=Math.min(u.maxHp,u.hp+u.maxHp*.12);u.guard=Math.min(u.guardMax,u.guard+12);
    u.healFlash=.25;this.event('ration',u);
   }
   if(u.tactic!=='advance'||u.retreatCooldown>0||u.hp>u.maxHp*TACTICS.retreatHp)continue;
   const threat=live.filter(v=>v.side!==u.side&&Math.hypot(v.x-u.x,v.y-u.y)<TACTICS.threatRange).sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
   if(!threat)continue;
   const retreat=this.findRetreat(u,threat);
   if(retreat){
    u.retreatPoint=retreat.point;u.coverId=retreat.cover.id;u.coverThreatId=threat.id;u.tactic='retreat';u.tacticTimer=TACTICS.retreatTime;
    u.retreatCooldown=TACTICS.retreatCooldown/(!u.side&&this.research.has('P16')?1.1:1);this.event('retreat',u);
    if(!u.side&&this.research.has('P20')&&!live.some(v=>v!==u&&v.coverId===u.coverId)){
     const escort=live.filter(v=>v!==u&&!v.side&&v.tactic==='advance'&&!v.waypoint&&v.hp>v.maxHp*.55&&distanceBetween(v,u)<130).sort((a,b)=>distanceBetween(a,u)-distanceBetween(b,u))[0];
     if(escort){escort.escortId=u.id;escort.escortUntil=this.time+2;this.event('escort',escort)}
    }
   }
  }
  // Nearby ready allies announce a coordinated charge before moving faster.
  for(const u of live){if(u.tactic!=='advance'||u.tacticCooldown>0)continue;
   const hasThreat=live.some(v=>v.side!==u.side&&distanceBetween(v,u)<TACTICS.threatRange);
   const signaled=!u.side&&this.research.has('S21')&&live.some(v=>!v.side&&v.tactic==='rally'&&distanceBetween(v,u)<160);
   if(!hasThreat&&!signaled)continue;
   const group=live.filter(v=>v.side===u.side&&v.tactic==='advance'&&v.tacticCooldown<=0&&Math.hypot(v.x-u.x,v.y-u.y)<=TACTICS.groupRadius).slice(0,3);
   if(group.length<3)continue;
   const point={x:clamp(group.reduce((sum,v)=>sum+v.x,0)/3,65,1735),y:clamp(group.reduce((sum,v)=>sum+v.y,0)/3,65,335)};
   // A small triangle avoids stacking soldiers or their labels. Mirror its tip
   // for the enemy side. Each unit has its own slot but shares a group centre.
   const dir=u.side?-1:1,slots=[[-24,-28],[-24,28],[24,0]];
   group.forEach((v,i)=>{v.tactic='rally';v.tacticTimer=TACTICS.rallyTime;v.tacticCooldown=TACTICS.chargeCooldown/(!v.side&&this.research.has('P19')?1.25:1);v.rallyGroup=u.id;v.rallyCenter=point;v.rallyPoint={x:point.x+dir*slots[i][0],y:point.y+slots[i][1]};this.event('rally',v)});
  }
 }
 step(dt){
  if(this.result||this.paused||!Number.isFinite(dt))return;dt=clamp(dt,0,.1);this.time+=dt;this.supply=Math.min(160,this.supply+treeSupplyRate(this.profile)*dt);this.cooldowns=this.cooldowns.map(v=>Math.max(0,v-dt));this.itemCooldown=Math.max(0,this.itemCooldown-dt);
  this.effects=this.effects.filter(e=>(e.life-=dt)>0);
  for(const u of this.units){
   u.flash=Math.max(0,u.flash-dt);u.healFlash=Math.max(0,(u.healFlash||0)-dt);
   u.stagger=Math.max(0,u.stagger-dt);
   if(this.time-(u.lastThreat??0)>2){
    const recovery=!u.side&&this.research.has('P16')?1.1:1;
    u.poise=Math.max(0,u.poise-dt*3*recovery);
    u.guard=Math.min(u.guardMax,u.guard+dt*13*recovery);
   }
  }
  this.updateCombat();
  this.updateTactics(dt);treeTick(this,dt);
  this.enemyClock-=dt;if(this.enemyClock<=0){const l=LEVELS[this.level-1],n=this.enemyIndex++;this.spawn(l.pattern[n%l.pattern.length],1,[80,200,320,145,255][n%5]);this.enemyClock=l.interval*Math.max(.68,1-this.time/400)}
  for(const u of this.units){
   if(u.hp<=0)continue;const c=u.stats;u.clock-=dt;let target=null,dist=Infinity;
   if(u.stagger>0){u.walking=false;continue}
   if(u.tactic==='shout'){u.walking=false;continue}
   if(u.tactic==='rally'&&u.rallyPoint){this.moveUnit(u,u.rallyPoint.x,u.rallyPoint.y,dt,c.speed,3);continue}
   if(u.tactic==='retreat'&&u.retreatPoint){this.moveUnit(u,u.retreatPoint.x,u.retreatPoint.y,dt,c.speed);continue}
   // Tree healers act only in their documented support conditions.
   const treeAlly=u.clock<=0?treeHealingTarget(this,u):null;if(treeAlly){u.clock=c.rate;u.walking=false;this.startAttack(u,treeAlly,{heal:true});continue}
   // Healers prioritize an injured nearby ally, but can still fight alone.
   if(u.type===6&&u.clock<=0){let ally=null,missing=0;for(const v of this.units){if(v.side!==u.side||v.hp<=0||v===u||Math.hypot(v.x-u.x,v.y-u.y)>190)continue;const deficit=v.maxHp-v.hp;if(deficit>missing){ally=v;missing=deficit}}if(ally&&missing>=8){u.clock=c.rate;u.walking=false;this.startAttack(u,ally,{heal:true});continue}}
   for(const v of this.units){if(v.side===u.side||v.hp<=0)continue;const d=Math.hypot(v.x-u.x,v.y-u.y);if(d<dist){dist=d;target=v}}
   if(!u.side&&u.type===11&&this.research.has('S09')&&u.spearsRecovered<2&&u.ammo<4&&dist>TACTICS.threatRange){
    const spent=this.spentSpears.findIndex(v=>distanceBetween(v,u)<100);
    if(spent>=0){this.spentSpears.splice(spent,1);u.ammo++;u.spearsRecovered++;this.event('recover',u)}
   }
   if(u.escortUntil>this.time&&dist>this.attackRange(u)){
    const ally=this.units.find(v=>v.id===u.escortId&&v.hp>0&&(v.tactic==='retreat'||v.id===u.treeSupport));
    if(ally){this.moveUnit(u,ally.x+22,ally.y,dt,c.speed*(u.treeSupport?1.6:1),24);continue}
   }
   if(!u.side&&u.type===2&&u.tactic==='advance'&&this.research.has('P08')&&u.guard<u.guardMax*.25&&(u.swapReady??0)<=this.time){
    const relief=this.units.find(v=>v!==u&&v.side===u.side&&v.type===2&&v.tactic==='advance'&&v.hp>0&&v.guard>v.guardMax*.65&&distanceBetween(v,u)<=64&&(v.swapReady??0)<=this.time&&!this.covers.some(cover=>cover.hp>0&&segmentDistance(u,v,cover)<COVER_GEOMETRY.clearance));
    if(relief){
     [u.x,relief.x]=[relief.x,u.x];[u.y,relief.y]=[relief.y,u.y];u.swapReady=relief.swapReady=this.time+8;
     if(this.research.has('S16'))relief.stableUntil=this.time+2;
     this.event('swap',relief);
    }
   }
   if(!u.side&&UNITS[u.type].treeRole==='flyingSword'&&treeHas(this.profile,'X23')){const leader=this.units.find(v=>v!==u&&!v.side&&v.type===u.type&&v.action?.targetId&&Math.hypot(v.x-u.x,v.y-u.y)<130);const shared=leader&&this.units.find(v=>v.id===leader.action.targetId&&v.side!==u.side&&v.hp>0);if(shared){target=shared;dist=Math.hypot(shared.x-u.x,shared.y-u.y)}}
   const baseX=u.side?70:1730,baseY=200,baseDist=Math.hypot(baseX-u.x,baseY-u.y);let tx,ty,d;
   if(target){tx=target.x;ty=target.y;d=dist}else{tx=baseX;ty=baseY;d=baseDist}
   const range=this.attackRange(u);
   let followingWaypoint=false;if(u.waypoint){const wd=Math.hypot(u.waypoint.x-u.x,u.waypoint.y-u.y);if(wd<22)u.waypoint=null;else if(!target||dist>range){tx=u.waypoint.x;ty=u.waypoint.y;d=wd;followingWaypoint=true}}
   const canDemolish=!u.side&&(UNITS[u.type].treeRole==='hammer'||u.type===9||(u.type===8&&this.research.has('N02')&&(u.axeCoverHits??0)<2));
   if(canDemolish&&d>range&&u.clock<=0){
    const cover=this.covers.find(c=>c.hp>0&&c.owner!=='player'&&c.material!=='stone'&&distanceBetween(u,c)<=range&&segmentDistance(u,{x:tx,y:ty},c)<30);
    if(cover&&this.startAttack(u,cover,{cover:true})){
     u.clock=c.rate;u.walking=false;
     continue;
    }
   }
   const attackRange=followingWaypoint?15:target?range:range+30;
   if(d>attackRange+.01){if(u.tactic==='cover')u.walking=false;else this.moveUnit(u,tx,ty,dt,c.speed*(u.tactic==='charge'?TACTICS.chargeSpeed:1),attackRange)}else{u.walking=false;if(u.clock<=0){u.clock=c.rate;this.startAttack(u,target)}}
  }
  // Only coordinated charge-mates repel one another, so converging on one
  // target doesn't turn the formation back into a single stacked sprite.
  // A few bounded projection passes handle all three pairs, including when a
  // pair starts coincident; ordinary movement and enemies are unaffected.
  const charging=this.units.filter(u=>u.hp>0&&u.tactic==='charge');
  for(let pass=0;pass<5;pass++)for(let i=0;i<charging.length;i++)for(let j=i+1;j<charging.length;j++){
   const a=charging[i],b=charging[j];if(a.side!==b.side||a.rallyGroup!==b.rallyGroup)continue;
   let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);if(d>=TACTICS.formationSeparation)continue;
   if(d<1e-9){dx=0;dy=a.id<b.id?1:-1;d=1}
   const push=(TACTICS.formationSeparation-d)/2,nx=dx/d,ny=dy/d;
   a.x=clamp(a.x-nx*push,35,1765);a.y=clamp(a.y-ny*push,35,365);b.x=clamp(b.x+nx*push,35,1765);b.y=clamp(b.y+ny*push,35,365);
  }
  this.units=this.units.filter(u=>{if(u.hp<=0){if(u.side)this.kills++;return false}return true});this.effects=this.effects.slice(-40);
  if(this.base[0]<=0)this.result='lose';else if(this.base[1]<=0)this.result='win';else if(this.time>=180)this.result='lose';
 }
}

// Placement clearance includes a soldier's body, not just the visible fence.
export const COVER_PLACEMENT=Object.freeze({limit:3,minX:220,maxX:550,minY:45,maxY:355,spacing:85,clearance:43});
export function hasOpenCoverRoute(covers){
 const step=10,minX=100,maxX=1700,minY=35,maxY=365,cols=(maxX-minX)/step+1,rows=(maxY-minY)/step+1;
 const live=covers.filter(c=>c.hp>0),blocked=new Uint8Array(cols*rows),queue=[],seen=new Uint8Array(cols*rows);
 // Conservative cell clearance prevents accepting a slit narrower than a unit.
 const radius=COVER_PLACEMENT.clearance+step/Math.SQRT2;
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const i=row*cols+col,x=minX+col*step,y=minY+row*step;
  if(live.some(c=>Math.hypot(c.x-x,c.y-y)<=radius))blocked[i]=1;
  else if(col===0){seen[i]=1;queue.push(i)}
 }
 for(let head=0;head<queue.length;head++){
  const i=queue[head],col=i%cols,row=Math.floor(i/cols);if(col===cols-1)return true;
  for(const next of [col>0?i-1:-1,col<cols-1?i+1:-1,row>0?i-cols:-1,row<rows-1?i+cols:-1]){
   if(next>=0&&!blocked[next]&&!seen[next]){seen[next]=1;queue.push(next)}
  }
 }
 return false;
}

// A draft never enters Battle.covers. Only confirm() and explicit undo() write.
export class CoverPlanner {
 constructor(battle){this.battle=battle;this.draft=null;this.history=[];this.angle=0}
 select(id){const c=this.battle.covers.find(c=>c.id===id&&c.owner==='player');if(!c||this.battle.time>0||this.battle.result)return false;this.angle=c.angle||0;this.draft={id:c.id,x:c.x,y:c.y,angle:this.angle};return true}
 preview(x,y){if(!this.draft)this.draft={id:null,x,y,angle:this.angle};else Object.assign(this.draft,{x,y});return this.validation()}
 rotate(){if(!this.draft)return false;this.angle=(this.draft.angle+Math.PI/2)%(Math.PI*2);this.draft.angle=this.angle;return true}
 cancel(){this.draft=null}
 validation(){
  const d=this.draft;if(!d)return {ok:false,code:'empty',reason:'点选位置或已有掩体，拖动可调整预览'};
  if(d.id!==null&&!this.battle.covers.some(c=>c.id===d.id&&c.owner==='player'))return {ok:false,code:'missing',reason:'这处掩体已不存在，请取消后重选'};
  const result=this.battle.validateCover(d.x,d.y,d.angle,d.id);if(!result.ok)return result;
  const original=this.battle.covers.find(c=>c.id===d.id);
  if(original&&original.x===d.x&&original.y===d.y&&Math.abs((original.angle||0)-d.angle)<1e-8)return {ok:false,code:'unchanged',reason:'已选中掩体：点新位置移动，或点击旋转'};
  return {...result,reason:d.id===null?'可放置，点击「确认放置」后生效':'可调整，点击「确认调整」后生效'};
 }
 confirm(){
  const status=this.validation();if(!status.ok)return status;
  const d=this.draft;
  if(d.id===null){const cover=this.battle.placeCover(d.x,d.y,d.angle);if(!cover)return this.validation();this.history.push({kind:'place',id:cover.id})}
  else {const c=this.battle.covers.find(c=>c.id===d.id),before={x:c.x,y:c.y,angle:c.angle||0};if(!this.battle.moveCover(d.id,d.x,d.y,d.angle))return this.validation();this.history.push({kind:'move',id:d.id,before})}
  this.draft=null;return {ok:true,code:'confirmed'};
 }
 get canUndo(){return !this.draft&&this.history.length>0&&this.battle.time===0&&!this.battle.result}
 undo(){
  if(!this.canUndo)return false;const action=this.history.at(-1);
  const ok=action.kind==='place'?this.battle.removeCover(action.id):this.battle.moveCover(action.id,action.before.x,action.before.y,action.before.angle);
  if(ok)this.history.pop();return ok;
 }
}
