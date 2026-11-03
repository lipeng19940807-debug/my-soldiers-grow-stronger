// Shared campaign data and a continuous, side-view battlefield simulation.
export const UNITS=[
 {name:'刀兵',role:'近战 · 突击',cost:22,hp:145,atk:25,range:34,speed:105,rate:.9,cd:1.4},
 {name:'弓兵',role:'远程 · 输出',cost:36,hp:82,atk:19,range:260,speed:79,rate:1.1,cd:2.2},
 {name:'盾兵',role:'防御 · 护阵',cost:45,hp:250,atk:17,range:36,speed:68,rate:1.05,cd:2.8},
 {name:'修仙兵',role:'修仙 · 灵力',cost:64,hp:115,atk:32,range:290,speed:92,rate:1.1,cd:4},
 {name:'科技兵',role:'科技 · 火力',cost:64,hp:105,atk:17,range:310,speed:84,rate:.48,cd:4}
];
const names=['山口前哨','土路遭遇','穿过麦田','山村守望','机枪阵地','补给争夺','侧翼突袭','石桥争夺','精锐来袭','夺回山口'];
export const LEVELS=names.map((name,i)=>({id:i+1,name,base:380+i*52,interval:4.7-i*.16,enemyScale:.68+i*.06,pattern:i<2?[0,0,1]:i<5?[0,1,2,0]:[0,2,1,2,0],gold:55+i*13,xp:30+i*8,desc:'击破敌方基地，守住我方阵地'}));
export function fresh(){return {schema:1,revision:0,gold:160,xp:0,cleared:[],wins:Array(10).fill(0),upgrades:[0,0,0],tech:0,items:{medkit:2,crate:1},lastBattle:null,updated:Date.now()}}
export function unitAvailable(p,i){if(!Number.isInteger(i)||i<0||i>=UNITS.length)return false;if(i<3)return true;return i===3?(p.branch==='cultivation'||p.branch==='fusion'):(p.branch==='technology'||p.branch==='fusion')}
export function learnBranch(p,key){if(!['cultivation','technology'].includes(key)||p.gold<100||p.branch===key||p.branch==='fusion')return false;p.gold-=100;p.branch=!p.branch||p.branch==='none'?key:'fusion';return true}
export function rank(p){return 1+Math.floor((p.xp||0)/120)}
export function unlocked(p){return Math.min(10,p.cleared.length+1)}
export function upgradeCost(p,i){return 65+(p.upgrades[i]||0)*45}
export function upgrade(p,i){if(!Number.isInteger(i)||i<0||i>2)return false;const cost=upgradeCost(p,i);if(p.upgrades[i]>=10||p.gold<cost)return false;p.gold-=cost;p.upgrades[i]++;return true}
export function reward(p,b){if(!b.result||b.claimed||p.lastBattle===b.id)return null;b.claimed=true;p.lastBattle=b.id;const l=LEVELS[b.level-1],first=!p.cleared.includes(b.level),win=b.result==='win',gold=win?l.gold+(first?40:0):12,xp=win?l.xp:8;p.gold+=gold;p.xp+=xp;let item=null;if(win){p.wins[b.level-1]++;if(first){p.cleared.push(b.level);p.cleared.sort((a,b)=>a-b)}item=p.wins[b.level-1]%2===0?'crate':'medkit';p.items[item]++}return {gold,xp,first:first&&win,item,win}}
export const COVER_REDUCTION=.6;
export const WORLD_WIDTH=1800,WORLD_HEIGHT=400;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
let uid=0;
export class Battle {
 constructor(level,p,id=globalThis.crypto?.randomUUID?.()||String(Date.now())){
  this.id=id;this.level=clamp(Math.trunc(level)||1,1,10);this.profile=structuredClone(p);this.time=0;this.supply=100;
  this.maxBase=[650,LEVELS[this.level-1].base];this.base=[...this.maxBase];this.units=[];this.effects=[];this.cooldowns=UNITS.map(()=>0);
  this.covers=[{x:480,y:100},{x:620,y:285},{x:970,y:165},{x:1200,y:310},{x:1370,y:75}].map((c,id)=>({...c,id,hp:120,maxHp:120}));
  this.enemyClock=3;this.enemyIndex=0;this.result=null;this.paused=false;this.claimed=false;this.kills=0;this.itemCooldown=0;this.usedItems={medkit:0,crate:0};
 }
 spawn(type,side=0,y=200,free=false){
  const c=UNITS[type];if(!c||![0,1].includes(side)||!Number.isFinite(y)||this.result||this.paused)return false;
  if(this.units.filter(u=>u.side===side&&u.hp>0).length>=24)return false;
  if(!side&&!unitAvailable(this.profile,type))return false;
  if(!side&&!free&&(this.cooldowns[type]>0||this.supply<c.cost))return false;
  if(!side&&!free){this.supply-=c.cost;this.cooldowns[type]=c.cd}
  const scale=side?LEVELS[this.level-1].enemyScale:1+(this.profile.upgrades[type<3?type:type-2]||0)*.14+(rank(this.profile)-1)*.025;
  this.units.push({id:uid++,type,side,x:side?1700:100,y:clamp(y,35,365),hp:c.hp*scale,maxHp:c.hp*scale,atk:c.atk*scale,clock:.1,flash:0,walking:true});return true;
 }
 initial(type,y=200){return this.spawn(type,0,y,true)}
 useItem(type){if(!['medkit','crate'].includes(type)||this.result||this.paused||this.itemCooldown>0||this.profile.items[type]-this.usedItems[type]<=0)return false;this.usedItems[type]++;this.itemCooldown=5;if(type==='medkit'){this.base[0]=Math.min(this.maxBase[0],this.base[0]+140);this.units.filter(u=>!u.side).forEach(u=>u.hp=Math.min(u.maxHp,u.hp+70))}else this.supply=Math.min(160,this.supply+65);return true}
 damage(attacker,target){
  let damage=attacker.atk,absorbed=0;let cover=null;
  if(UNITS[attacker.type].range>60){cover=this.covers.find(c=>c.hp>0&&Math.hypot(c.x-target.x,c.y-target.y)<50&&(attacker.x-target.x)*(c.x-target.x)>0)}
  if(cover){absorbed=Math.min(cover.hp,damage*COVER_REDUCTION);cover.hp-=absorbed;damage-=absorbed}
  target.hp-=damage;target.flash=.1;this.effects.push({x:attacker.x,y:attacker.y,toX:target.x,toY:target.y,life:.22,side:attacker.side,type:attacker.type,damage:Math.round(damage),covered:absorbed>0});return {damage,absorbed,broken:!!cover&&cover.hp<=0};
 }
 step(dt){
  if(this.result||this.paused||!Number.isFinite(dt))return;dt=clamp(dt,0,.1);this.time+=dt;this.supply=Math.min(160,this.supply+7*dt);this.cooldowns=this.cooldowns.map(v=>Math.max(0,v-dt));this.itemCooldown=Math.max(0,this.itemCooldown-dt);
  this.enemyClock-=dt;if(this.enemyClock<=0){const l=LEVELS[this.level-1],n=this.enemyIndex++;this.spawn(l.pattern[n%l.pattern.length],1,[80,200,320,145,255][n%5]);this.enemyClock=l.interval*Math.max(.68,1-this.time/400)}
  for(const u of this.units){if(u.hp<=0)continue;const c=UNITS[u.type];u.clock-=dt;u.flash=Math.max(0,u.flash-dt);let target=null,dist=Infinity;
   for(const v of this.units){if(v.side===u.side||v.hp<=0)continue;const d=Math.hypot(v.x-u.x,v.y-u.y);if(d<dist){dist=d;target=v}}
   const baseX=u.side?70:1730,baseY=200,baseDist=Math.hypot(baseX-u.x,baseY-u.y);let tx,ty,d;
   if(target){tx=target.x;ty=target.y;d=dist}else{tx=baseX;ty=baseY;d=baseDist}
   const attackRange=target?c.range:c.range+30;
   if(d>attackRange){const move=Math.min(c.speed*dt,d-attackRange);u.x=clamp(u.x+(tx-u.x)/d*move,35,1765);u.y=clamp(u.y+(ty-u.y)/d*move,35,365);u.walking=move>0}else{u.walking=false;if(u.clock<=0){u.clock=c.rate;if(target)this.damage(u,target);else{this.base[1-u.side]=Math.max(0,this.base[1-u.side]-u.atk);this.effects.push({x:u.x,y:u.y,toX:baseX,toY:baseY,life:.22,side:u.side,type:u.type,damage:Math.round(u.atk)})}}}
  }
  this.units=this.units.filter(u=>{if(u.hp<=0){if(u.side)this.kills++;return false}return true});this.effects=this.effects.filter(e=>(e.life-=dt)>0).slice(-40);
  if(this.base[0]<=0)this.result='lose';else if(this.base[1]<=0)this.result='win';else if(this.time>=180)this.result='lose';
 }
}
