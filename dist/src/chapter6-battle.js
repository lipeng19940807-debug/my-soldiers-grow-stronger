import {moveFieldUnit} from './field-geometry.js';
import {blastFortifications} from './field-siege.js';
import {visitFieldNeighbors} from './field-spatial.js';
import {attackVisual} from './field-attack-visuals.js';
import {treeHas} from './tree-progression.js';

export const BANNER_RADIUS=110;
export const BANNER_CAPTURE_RATE=1.2;
export const CANNON_RADIUS=100;
const CANNON_FLIGHT=.52;
const MAX_SHELLS=1200;
const SHOCK_DURATION=2;
const LIGHTNING_RADIUS=85;
const dist2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2;

export function chapter6BannerNearby(battle,unit){
 const grid=battle.chapter6BannerGrid;
 if(!grid)return false;
 let supported=false;
 grid.visit(unit.side,unit,BANNER_RADIUS,ally=>{
  if(ally===unit)return;
  supported=true;
  return false;
 });
 return supported;
}

export function chapter6RifleDamage(source,target,damage){
 if(source.type!==34)return damage;
 if(target.guard>0){
  target.guard=Math.max(0,target.guard-18);
  damage*=1.12;
 }
 return damage*(target.walking?1:1.15);
}

export function armFieldGun(battle,unit,dt){
 if(unit.x!==unit.gunX||unit.y!==unit.gunY){
  unit.gunX=unit.x;
  unit.gunY=unit.y;
  unit.gunSetup=0;
 }
 const required=!unit.side&&treeHas(battle.profile,'T34')?.9:1.2;
 unit.gunSetup=Math.min(required,unit.gunSetup+dt);
 return unit.gunSetup+1e-9>=required;
}

// Select the nearest bounded group with stable tie breaks, regardless of grid iteration order.
function nearbyTargets(battle,side,point,radius,limit,exclude){
 const candidates=[];
 visitFieldNeighbors(battle,side,point,radius,(unit,distance)=>{
  if(unit===exclude)return;
  const index=candidates.findIndex(entry=>distance<entry.distance||distance===entry.distance&&unit.id<entry.unit.id);
  if(index<0){
   if(candidates.length<limit)candidates.push({unit,distance});
  }else{
   candidates.splice(index,0,{unit,distance});
   if(candidates.length>limit)candidates.pop();
  }
 });
 return candidates.map(entry=>entry.unit);
}

function shock(battle,source,target,scale){
 battle.hit(source,target,scale);
 if(target.hp>0)target.shockedUntil=battle.time+SHOCK_DURATION;
}
function strikeLightning(battle,source,target){
 const others=nearbyTargets(battle,1-source.side,target,LIGHTNING_RADIUS,2,target);
 shock(battle,source,target,1);
 battle.pushHighlight({kind:'lightning',x:target.x,y:target.y,fromX:source.x,fromY:source.y,life:.25,duration:.25});
 for(const chained of others){
  shock(battle,source,chained,.45);
  battle.pushHighlight({kind:'lightning',x:chained.x,y:chained.y,fromX:target.x,fromY:target.y,life:.25,duration:.25});
 }
}

export function chapter6Attack(battle,source,target){
 if(source.type===36){
  strikeLightning(battle,source,target);
  return true;
 }
 if(source.type!==35)return false;
 const shells=battle.chapter6Shells??=[];
 if(shells.length>=MAX_SHELLS)return true;
 shells.push({
  x:target.x,y:target.y,target:target.preset?null:target,
  due:battle.time+CANNON_FLIGHT,source:{...source},
 });
 if(battle.effects.length<75){
  const effect=attackVisual(source,target);
  battle.effects.push({...effect,flight:CANNON_FLIGHT,duration:CANNON_FLIGHT+.2,life:CANNON_FLIGHT+.2});
 }
 return true;
}

function shoveLightInfantry(battle,shell,unit){
 if(unit.hp<=0||unit.ranged||unit.guardMax>0||unit.type===27)return;
 const x=unit.x-shell.x,y=unit.y-shell.y;
 const distance=Math.hypot(x,y);
 const dx=distance>0?x/distance:unit.side?1:-1,dy=distance>0?y/distance:0;
 moveFieldUnit(battle,unit,{x:unit.x+dx*20,y:unit.y+dy*20},1,20);
}
function cannonImpact(battle,shell){
 const {source,target}=shell;
 const primary=target?.hp>0&&dist2(target,shell)<=CANNON_RADIUS**2?target:null;
 const victims=nearbyTargets(battle,1-source.side,shell,CANNON_RADIUS,primary?5:6,primary);
 if(primary)victims.unshift(primary);
 const combo=source.side===0&&battle.fieldGrowth.synergies.has('thunderSiege');
 const shocked=unit=>unit.shockedUntil>battle.time;
 const breach=combo&&victims.some(shocked);
 const workshop=source.side===0&&battle.fieldGrowth.cannonWorkshop?1.15:1;
 blastFortifications(battle,source,shell,CANNON_RADIUS,(breach?2.24:1.6)*workshop);
 for(const unit of victims){
  const pierce=combo&&shocked(unit)&&unit.guard>0;
  if(pierce)unit.guard=Math.max(0,unit.guard-Math.max(18,source.atk*.3));
  battle.hit(source,unit,(unit===primary?1:.45)*(pierce?1.15:1),{skipCover:true,blast:true});
  shoveLightInfantry(battle,shell,unit);
 }
 battle.pushHighlight({kind:'blast',x:shell.x,y:shell.y,radius:CANNON_RADIUS,side:source.side,life:.55,duration:.55});
 battle.triggerShake(3,.13);
 battle.pushAudio('blast',1);
}

export function chapter6Tick(battle){
 const shells=battle.chapter6Shells;
 if(!shells?.length)return;
 let waiting=0;
 for(const shell of shells){
  if(shell.due>battle.time+1e-9)shells[waiting++]=shell;
  else cannonImpact(battle,shell);
 }
 shells.length=waiting;
}

export function chapter6Clear(battle){
 if(battle.chapter6Shells)battle.chapter6Shells.length=0;
}
