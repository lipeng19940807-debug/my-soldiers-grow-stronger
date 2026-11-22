import {treeHas} from './tree-progression.js';
import {attackVisual} from './field-attack-visuals.js';
// Transient, battle-local state. At most one in-flight spell per active caster.
export const CHAPTER5_QUEUE_CAP=1000;
const CELL=96;
export function chapter5Index(b){
 const bins=[new Map(),new Map()];
 for(const u of b.units){if(u.hp<=0)continue;const key=`${Math.floor(u.x/CELL)}:${Math.floor(u.y/CELL)}`;let bucket=bins[u.side].get(key);if(!bucket)bins[u.side].set(key,bucket=[]);bucket.push(u)}
 b.chapter5Bins=bins;
}
export function chapter5Nearby(b,side,point,radius,max=3,exclude=null){
 const found=[];if(!b.chapter5Bins)chapter5Index(b);
 for(let x=Math.floor((point.x-radius)/CELL);x<=Math.floor((point.x+radius)/CELL);x++)for(let y=Math.floor((point.y-radius)/CELL);y<=Math.floor((point.y+radius)/CELL);y++){
  const bucket=b.chapter5Bins[side].get(`${x}:${y}`)||[];
  for(const u of bucket)if(u.hp>0&&u!==exclude&&(u.x-point.x)**2+(u.y-point.y)**2<=radius*radius){found.push(u);if(found.length>=max)return found}
 }
 return found;
}
export function chapter5GuardDamage(b,t,damage){
 if(t.chapter5GuardUntil>b.time&&!t.chapter5GuardSpent&&damage>=t.maxHp*.12){t.chapter5GuardSpent=true;b.event('aegis',t);return damage*.8}
 return damage;
}
export function chapter5Attack(b,u,t){
 if(![30,31,33].includes(u.type))return false;
 b.chapter5Pending??=[];
 // Cooldown limits make this unreachable in normal play; never fall back to instant damage.
 if(b.chapter5Pending.length>=CHAPTER5_QUEUE_CAP)return true;
 const effect=attackVisual(u,t);
 b.chapter5Pending.push({source:u,target:t,x:t.x,y:t.y,due:b.time+effect.flight,attack:{...u},type:u.type,visual:effect});
 if(b.effects.length<75)b.effects.push(effect);
 return true;
}
function ignite(b,source,target,attack){
 if(target.hp<=0)return;
 b.chapter5Burns??=new Map();const old=b.chapter5Burns.get(target.id);
 // One global layer. A refresh keeps the tick cadence; weaker sources cannot replace its power.
 if(old&&old.source.hp>0&&old.until>=b.time){old.until=b.time+2;old.remaining=2;if(attack.atk>old.attack.atk){old.attack=attack;old.source=source}return}
 if(b.chapter5Burns.size<1000)b.chapter5Burns.set(target.id,{source,target,attack,next:b.time+1,until:b.time+2,remaining:2});
}
export function chapter5Tick(b,dt=0){
 if(b.phase!=='battle'||!b.chapter5Enabled)return;
 chapter5Index(b);
 for(const u of b.units){
  if(u.hp<=0||u.type!==32||u.chapter5GuardCast)continue;
  if(!chapter5Nearby(b,1-u.side,u,230,1).length)continue;
  u.chapter5GuardCast=true;
  const allies=chapter5Nearby(b,u.side,u,70,500,u).filter(v=>!v.chapter5GuardReceived).slice(0,3);
  for(const v of [u,...allies]){if(v.chapter5GuardReceived)continue;v.chapter5GuardReceived=true;v.chapter5GuardUntil=b.time+(!u.side&&treeHas(b.profile,'X28')?10:8);v.chapter5GuardSpent=false;b.event('aegis',v)}
 }
 const waiting=[];
 for(const cast of b.chapter5Pending||[]){
  if(cast.source.hp<=0)continue;
  if(cast.type===30&&cast.target.hp>0){cast.visual.tx=cast.target.x;cast.visual.ty=cast.target.y}
  if(cast.due>b.time+1e-9){waiting.push(cast);continue}
  const {source,attack,target,type}=cast;
  if(type===30){if(target.hp>0&&target.side!==source.side)b.hit(attack,target);continue}
  const radius=type===31?42:45,targets=[];
  if(target.hp>0&&target.side!==source.side&&(target.x-cast.x)**2+(target.y-cast.y)**2<=radius*radius)targets.push(target);
  targets.push(...chapter5Nearby(b,1-source.side,cast,radius,3-targets.length,target));
  for(const victim of targets){b.hit(attack,victim,victim===target?1:type===31?.35:.3,{skipCover:type===31,blast:victim===target});if(type===33)ignite(b,source,victim,attack)}
  b.pushHighlight?.({kind:'blast',x:cast.x,y:cast.y,radius,side:source.side,flame:type===33,life:.46,duration:.46});
  b.triggerShake?.(2.2,.11);
  b.pushAudio?.('blast',1);
  if(type===33&&targets.length&&!source.side&&treeHas(b.profile,'X30'))source.clock=Math.max(.25+dt,source.clock-.15);
 }
 b.chapter5Pending=waiting;
 for(const [id,burn]of b.chapter5Burns||[]){
  if(burn.source.hp<=0||burn.target.hp<=0||burn.until<b.time-1e-9){b.chapter5Burns.delete(id);continue}
  if(b.time+1e-9>=burn.next){b.hit(burn.attack,burn.target,.08,{burn:true});burn.next+=1;burn.remaining--;if(!burn.remaining||burn.target.hp<=0)b.chapter5Burns.delete(id)}
 }
}
export function chapter5Clear(b){b.chapter5Pending=[];b.chapter5Burns?.clear();b.chapter5Bins=null}
