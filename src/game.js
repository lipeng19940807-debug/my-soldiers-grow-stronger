import {nodeStatus} from './progression.js';
// Shared campaign data and a continuous, side-view battlefield simulation.
// Unit IDs 0–4 and save schema 1 remain stable for existing campaigns.
export const UNITS=[
 {name:'棍棒勇士',role:'近战 · 突击',cost:22,hp:145,atk:25,range:34,speed:105,rate:.9,cd:1.4,ability:'勇往直前'},
 {name:'投石手',role:'远程 · 输出',cost:36,hp:82,atk:19,range:260,speed:79,rate:1.1,cd:2.2,ability:'远程压制'},
 {name:'木盾卫',role:'防御 · 护阵',cost:45,hp:250,atk:17,range:36,speed:68,rate:1.05,cd:2.8,ability:'远程伤害降低 25%'},
 {name:'修仙兵',role:'修仙 · 灵力',cost:64,hp:115,atk:32,range:290,speed:92,rate:1.1,cd:4,ability:'灵力穿透部分掩体'},
 {name:'科技兵',role:'科技 · 火力',cost:64,hp:105,atk:17,range:310,speed:84,rate:.48,cd:4,ability:'高速连射'},
 {name:'斥候',role:'机动 · 切后排',cost:42,hp:100,atk:22,range:30,speed:145,rate:.8,cd:3,ability:'对远程兵伤害提高 35%',unlock:2},
 {name:'灵医',role:'修仙 · 治疗',cost:70,hp:95,atk:12,range:205,speed:85,rate:1.35,cd:5,ability:'治疗附近受伤友军',branch:'cultivation',unlock:3},
 {name:'爆破兵',role:'科技 · 范围',cost:76,hp:100,atk:29,range:245,speed:72,rate:1.8,cd:5,ability:'攻击对周围敌军造成溅射',branch:'technology',unlock:3}
];
const names=['山口前哨','土路遭遇','穿过荒草','山村守望','木盾阵地','补给争夺','侧翼突袭','石桥争夺','勇士来袭','夺回山口'];
const patterns=[[0,0,1],[0,1,0,2],[0,1,2,5],[2,0,1,5],[1,0,2,1,5],[0,5,2,1,2],[5,1,0,5,2],[2,1,5,0,2],[1,2,5,1,0],[2,5,1,0,2,5,1]];
const desc=['熟悉战场和基础兵种','投石手加入战斗','斥候开始穿插','守住村落两翼','木盾与投石手协同','混合兵种争夺补给','快速敌军从多方向推进','木盾阵列守护石桥','敌方勇士集结','敌军集结，击破山口营地'];
export const LEVELS=names.map((name,i)=>({id:i+1,name,base:380+i*52,interval:4.7-i*.16,enemyScale:.68+i*.06,pattern:patterns[i],gold:55+i*13,xp:30+i*8,desc:desc[i]}));
export function fresh(){return {schema:1,revision:0,gold:160,xp:0,cleared:[],wins:Array(10).fill(0),upgrades:[0,0,0],tech:0,items:{medkit:2,crate:1},lastBattle:null,updated:Date.now()}}
export function unitAvailable(p,i){
 if(!Number.isInteger(i)||i<0||i>=UNITS.length)return false;
 const u=UNITS[i],progress=p.cleared?.length||0;
 if(u.unlock&&progress<u.unlock)return false;
 const branch=u.branch||(i===3?'cultivation':i===4?'technology':null);
 return !branch||nodeStatus(p,branch==='technology'?'firearms':'cultivation').state==='learned';
}
// 'fusion' is the legacy storage value for knowing both independent disciplines.
export function learnBranch(p,key){if(!['cultivation','technology'].includes(key)||p.gold<100||p.branch===key||p.branch==='fusion')return false;p.gold-=100;p.branch=!p.branch||p.branch==='none'?key:'fusion';return true}
export function rank(p){return 1+Math.floor((p.xp||0)/120)}
export function unlocked(p){return Math.min(10,p.cleared.length+1)}
export function upgradeCost(p,i){return 65+(p.upgrades[i]||0)*45}
export function upgrade(p,i){if(!Number.isInteger(i)||i<0||i>2)return false;const cost=upgradeCost(p,i);if(p.upgrades[i]>=10||p.gold<cost)return false;p.gold-=cost;p.upgrades[i]++;return true}
export function reward(p,b){if(!b.result||b.claimed||p.lastBattle===b.id)return null;b.claimed=true;p.lastBattle=b.id;for(const key of ['medkit','crate'])p.items[key]=Math.max(0,p.items[key]-(b.usedItems?.[key]||0));const l=LEVELS[b.level-1],first=!p.cleared.includes(b.level),win=b.result==='win',gold=win?l.gold+(first?40:0):12,xp=win?l.xp:8;p.gold+=gold;p.xp+=xp;let item=null;if(win){p.wins[b.level-1]++;if(first){p.cleared.push(b.level);p.cleared.sort((a,b)=>a-b)}item=p.wins[b.level-1]%2===0?'crate':'medkit';p.items[item]++}return {gold,xp,first:first&&win,item,win}}
export const COVER_REDUCTION=.6;
// Concentrated tuning values: seconds, world units and multipliers.
export const TACTICS=Object.freeze({threatRange:260,retreatHp:.65,coverSearch:180,retreatTime:3,retreatCooldown:12,groupRadius:105,formationSeparation:42,rallyTime:1.2,shoutTime:.7,chargeTime:2.4,chargeCooldown:15,chargeSpeed:1.4,chargeDamage:1.2,shieldCounter:.7});
export const WORLD_WIDTH=1800,WORLD_HEIGHT=400;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const layouts=[
 [[480,100],[620,285],[970,165],[1200,310],[1370,75]],
 [[420,250],[650,90],[850,300],[1120,115],[1370,260]],
 [[500,200],[740,75],[880,300],[1080,200],[1310,95]],
 [[430,90],[590,310],[890,200],[1190,75],[1360,290]]
];
let uid=0;
export class Battle {
 constructor(level,p,id=globalThis.crypto?.randomUUID?.()||String(Date.now()),options={}){
  this.id=id;this.level=clamp(Math.trunc(level)||1,1,10);this.profile=structuredClone(p);this.time=0;this.supply=100;
  this.maxBase=[650,LEVELS[this.level-1].base];this.base=[...this.maxBase];this.units=[];this.effects=[];this.events=[];this.cooldowns=UNITS.map(()=>0);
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
  const upgradeIndex=type<3?type:type===3||type===6?1:type===4||type===7?2:0;
  const scale=side?LEVELS[this.level-1].enemyScale:1+(this.profile.upgrades[upgradeIndex]||0)*.14+(rank(this.profile)-1)*.025;
  this.units.push({id:uid++,type,side,x:side?1700:100,y:clamp(y,35,365),hp:c.hp*scale,maxHp:c.hp*scale,atk:c.atk*scale,clock:.1,flash:0,walking:true,tactic:'advance',tacticTimer:0,tacticCooldown:0,retreatCooldown:0,waypoint:!side&&!free&&this.rally?{...this.rally}:null});return true;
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
 placeCover(x,y,angle=0){if(!this.validateCover(x,y,angle).ok)return false;const c={id:this.nextCoverId++,x,y,angle,owner:'player',hp:120,maxHp:120};this.covers.push(c);return c}
 moveCover(id,x,y,angle=0){const c=this.covers.find(c=>c.id===id&&c.owner==='player');if(!c||!this.validateCover(x,y,angle,id).ok)return false;Object.assign(c,{x,y,angle});return true}
 removeCover(id){const i=this.covers.findIndex(c=>c.id===id&&c.owner==='player');if(i<0||this.time>0||this.result)return false;this.covers.splice(i,1);return true}
 setRally(x,y){if(this.result||!Number.isFinite(x)||!Number.isFinite(y)||x<100||x>900||y<35||y>365)return false;this.rally={x,y};return true}
 initial(type,y=200){return this.spawn(type,0,y,true)}
 useItem(type){if(!['medkit','crate'].includes(type)||this.result||this.paused||this.itemCooldown>0||this.profile.items[type]-this.usedItems[type]<=0)return false;this.usedItems[type]++;this.itemCooldown=5;if(type==='medkit'){this.base[0]=Math.min(this.maxBase[0],this.base[0]+140);this.units.filter(u=>!u.side).forEach(u=>u.hp=Math.min(u.maxHp,u.hp+70))}else this.supply=Math.min(160,this.supply+65);return true}
 damage(attacker,target,multiplier=1){
  let damage=attacker.atk*multiplier,absorbed=0;let cover=null;
  if(attacker.tactic==='charge'){damage*=TACTICS.chargeDamage;if(target.type===2){damage*=TACTICS.shieldCounter;this.event('counter',target)}}
  if(attacker.type===5&&UNITS[target.type].range>60)damage*=1.35;
  if(target.type===2&&UNITS[attacker.type].range>60)damage*=.75;
  if(UNITS[attacker.type].range>60){cover=this.covers.find(c=>{const nx=Math.cos(c.angle||0),ny=Math.sin(c.angle||0);return c.hp>0&&Math.hypot(c.x-target.x,c.y-target.y)<50&&((attacker.x-target.x)*nx+(attacker.y-target.y)*ny)*((c.x-target.x)*nx+(c.y-target.y)*ny)>0})}
  if(cover){absorbed=Math.min(cover.hp,damage*COVER_REDUCTION*(attacker.type===3?.5:1));cover.hp-=absorbed;damage-=absorbed}
  target.hp-=damage;target.flash=.1;this.effects.push({x:attacker.x,y:attacker.y,toX:target.x,toY:target.y,life:.22,side:attacker.side,type:attacker.type,damage:Math.round(damage),covered:absorbed>0});return {damage,absorbed,broken:!!cover&&cover.hp<=0};
 }
 event(kind,u){this.events.push({kind,unitId:u.id,side:u.side,x:u.x,y:u.y,life:1.2});if(this.events.length>40)this.events.shift()}
 updateTactics(dt){
  for(const e of this.events)e.life-=dt;this.events=this.events.filter(e=>e.life>0);
  const live=this.units.filter(u=>u.hp>0);
  for(const u of live){
   u.tacticCooldown=Math.max(0,u.tacticCooldown-dt);u.retreatCooldown=Math.max(0,u.retreatCooldown-dt);
   if(u.tactic!=='advance')u.tacticTimer-=dt;
   if(u.tactic==='rally'&&u.tacticTimer<=0){const group=live.filter(v=>v.rallyGroup===u.rallyGroup&&(v.tactic==='rally'||v.tactic==='shout')&&Math.hypot(v.x-u.rallyCenter.x,v.y-u.rallyCenter.y)<=TACTICS.groupRadius*1.2);if(group.length>=3){u.tactic='shout';u.tacticTimer=TACTICS.shoutTime;this.event('shout',u)}else{u.tactic='advance';u.rallyPoint=null}}
   else if(u.tactic==='shout'&&u.tacticTimer<=0){u.tactic='charge';u.tacticTimer=TACTICS.chargeTime;this.event('charge',u)}
   else if((u.tactic==='charge'||u.tactic==='retreat')&&u.tacticTimer<=0){u.tactic='advance';u.retreatPoint=null}
   if(u.tactic==='retreat'&&u.retreatPoint&&Math.hypot(u.x-u.retreatPoint.x,u.y-u.retreatPoint.y)<12){u.tactic='advance';u.retreatPoint=null}
   if(u.tactic!=='advance'||u.retreatCooldown>0||u.hp>u.maxHp*TACTICS.retreatHp)continue;
   const threat=live.filter(v=>v.side!==u.side&&Math.hypot(v.x-u.x,v.y-u.y)<TACTICS.threatRange).sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
   if(!threat)continue;
   const cover=this.covers.filter(c=>c.hp>0&&Math.hypot(c.x-u.x,c.y-u.y)<TACTICS.coverSearch).sort((a,b)=>Math.hypot(a.x-u.x,a.y-u.y)-Math.hypot(b.x-u.x,b.y-u.y))[0];
   if(cover){const dx=cover.x-threat.x,dy=cover.y-threat.y,length=Math.hypot(dx,dy)||1;u.retreatPoint={x:clamp(cover.x+dx/length*24,35,1765),y:clamp(cover.y+dy/length*24,35,365)};u.tactic='retreat';u.tacticTimer=TACTICS.retreatTime;u.retreatCooldown=TACTICS.retreatCooldown;this.event('retreat',u)}
  }
  // Nearby ready allies announce a coordinated charge before moving faster.
  for(const u of live){if(u.tactic!=='advance'||u.tacticCooldown>0)continue;
   if(!live.some(v=>v.side!==u.side&&Math.hypot(v.x-u.x,v.y-u.y)<TACTICS.threatRange))continue;
   const group=live.filter(v=>v.side===u.side&&v.tactic==='advance'&&v.tacticCooldown<=0&&Math.hypot(v.x-u.x,v.y-u.y)<=TACTICS.groupRadius).slice(0,3);
   if(group.length<3)continue;
   const point={x:clamp(group.reduce((sum,v)=>sum+v.x,0)/3,65,1735),y:clamp(group.reduce((sum,v)=>sum+v.y,0)/3,65,335)};
   // A small triangle avoids stacking soldiers or their labels. Mirror its tip
   // for the enemy side. Each unit has its own slot but shares a group centre.
   const dir=u.side?-1:1,slots=[[-24,-28],[-24,28],[24,0]];
   group.forEach((v,i)=>{v.tactic='rally';v.tacticTimer=TACTICS.rallyTime;v.tacticCooldown=TACTICS.chargeCooldown;v.rallyGroup=u.id;v.rallyCenter=point;v.rallyPoint={x:point.x+dir*slots[i][0],y:point.y+slots[i][1]};this.event('rally',v)});
  }
 }
 step(dt){
  if(this.result||this.paused||!Number.isFinite(dt))return;dt=clamp(dt,0,.1);this.time+=dt;this.supply=Math.min(160,this.supply+7*dt);this.cooldowns=this.cooldowns.map(v=>Math.max(0,v-dt));this.itemCooldown=Math.max(0,this.itemCooldown-dt);
  this.updateTactics(dt);
  this.enemyClock-=dt;if(this.enemyClock<=0){const l=LEVELS[this.level-1],n=this.enemyIndex++;this.spawn(l.pattern[n%l.pattern.length],1,[80,200,320,145,255][n%5]);this.enemyClock=l.interval*Math.max(.68,1-this.time/400)}
  for(const u of this.units){if(u.hp<=0)continue;const c=UNITS[u.type];u.clock-=dt;u.flash=Math.max(0,u.flash-dt);let target=null,dist=Infinity;
   if(u.tactic==='shout'){u.walking=false;continue}
   if(u.tactic==='rally'&&u.rallyPoint){const dx=u.rallyPoint.x-u.x,dy=u.rallyPoint.y-u.y,d=Math.hypot(dx,dy);if(d>3){const move=Math.min(c.speed*dt,d-3);u.x+=dx/d*move;u.y+=dy/d*move;u.walking=true}else u.walking=false;continue}
   if(u.tactic==='retreat'&&u.retreatPoint){const dx=u.retreatPoint.x-u.x,dy=u.retreatPoint.y-u.y,d=Math.hypot(dx,dy);if(d>0){const move=Math.min(c.speed*dt,d);u.x+=dx/d*move;u.y+=dy/d*move;u.walking=true}continue}
   // Healers prioritize an injured nearby ally, but can still fight alone.
   if(u.type===6&&u.clock<=0){let ally=null,missing=0;for(const v of this.units){if(v.side!==u.side||v.hp<=0||v===u||Math.hypot(v.x-u.x,v.y-u.y)>190)continue;const deficit=v.maxHp-v.hp;if(deficit>missing){ally=v;missing=deficit}}if(ally&&missing>=8){const healed=Math.min(missing,25*(u.maxHp/UNITS[6].hp));ally.hp+=healed;u.clock=c.rate;u.walking=false;this.effects.push({x:u.x,y:u.y,toX:ally.x,toY:ally.y,life:.22,side:u.side,type:u.type,heal:Math.round(healed)});continue}}
   for(const v of this.units){if(v.side===u.side||v.hp<=0)continue;const d=Math.hypot(v.x-u.x,v.y-u.y);if(d<dist){dist=d;target=v}}
   const baseX=u.side?70:1730,baseY=200,baseDist=Math.hypot(baseX-u.x,baseY-u.y);let tx,ty,d;
   if(target){tx=target.x;ty=target.y;d=dist}else{tx=baseX;ty=baseY;d=baseDist}
   let followingWaypoint=false;if(u.waypoint){const wd=Math.hypot(u.waypoint.x-u.x,u.waypoint.y-u.y);if(wd<22)u.waypoint=null;else if(!target||dist>c.range){tx=u.waypoint.x;ty=u.waypoint.y;d=wd;followingWaypoint=true}}
   const attackRange=followingWaypoint?15:target?c.range:c.range+30;
   if(d>attackRange+.01){const move=Math.min(c.speed*(u.tactic==='charge'?TACTICS.chargeSpeed:1)*dt,d-attackRange);let vx=(tx-u.x)/d,vy=(ty-u.y)/d;
    // Deflect around an obstacle on the current path, preserving free 2-D movement.
    for(const rock of this.covers){if(rock.hp<=0||(target&&!followingWaypoint&&dist<c.range+50))continue;const rx=rock.x-u.x,ry=rock.y-u.y,forward=rx*vx+ry*vy,across=rx*vy-ry*vx;if(forward>0&&forward<58&&Math.abs(across)<36){const sign=across===0?(u.id%2?1:-1):Math.sign(across);vx+=-vy*sign*1.2;vy+=(tx-u.x)/d*sign*1.2;const length=Math.hypot(vx,vy);vx/=length;vy/=length;break}}
    u.x=clamp(u.x+vx*move,35,1765);u.y=clamp(u.y+vy*move,35,365);u.walking=move>0}else{u.walking=false;if(u.clock<=0){u.clock=c.rate;if(target){this.damage(u,target);if(u.type===7)for(const v of this.units){if(v!==target&&v.side!==u.side&&v.hp>0&&Math.hypot(v.x-target.x,v.y-target.y)<=65)this.damage(u,v,.45)}}else{this.base[1-u.side]=Math.max(0,this.base[1-u.side]-u.atk);this.effects.push({x:u.x,y:u.y,toX:baseX,toY:baseY,life:.22,side:u.side,type:u.type,damage:Math.round(u.atk)})}}}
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
  this.units=this.units.filter(u=>{if(u.hp<=0){if(u.side)this.kills++;return false}return true});this.effects=this.effects.filter(e=>(e.life-=dt)>0).slice(-40);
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
