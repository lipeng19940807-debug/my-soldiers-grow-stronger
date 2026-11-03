export const UNITS=[{name:'大刀队',role:'近战 · 高生命',cost:22,hp:110,atk:22,range:28,speed:38,rate:.9,cd:1.4},{name:'步枪队',role:'远程 · 稳定输出',cost:36,hp:62,atk:15,range:230,speed:30,rate:1.15,cd:2.2},{name:'机枪队',role:'压制 · 快速连射',cost:62,hp:85,atk:8,range:260,speed:22,rate:.28,cd:4}];
const names=['山口前哨','土路遭遇','穿过麦田','山村守望','机枪阵地','补给争夺','侧翼突袭','石桥争夺','精锐来袭','夺回山口'];
export const LEVELS=names.map((name,i)=>({id:i+1,name,base:160+i*38,interval:4.8-i*.14,enemyScale:.7+i*.055,pattern:i<2?[0,0,1]:i<4?[0,1,0,1]:i<6?[0,1,2,0]:i<8?[1,0,2,1]:[0,2,1,2,0],gold:55+i*13,xp:30+i*8,desc:['敌军步兵较少，熟悉召兵与推进','步枪手加入，近战在前保护后排','敌军更频繁，保持兵力不断档','远程交替出击，混合编队推进','机枪压制，使用大刀队吸引火力','摧毁补给点，奖励更多金币','敌军节奏加快，及时补充前排','火力交错，先攒军需再集中出兵','精锐增援，升级后再来挑战','敌军主阵地，三兵种协同突破'][i]}));
export function fresh(){return {schema:1,revision:0,gold:160,xp:0,cleared:[],wins:Array(10).fill(0),upgrades:[0,0,0],tech:0,items:{medkit:2,crate:1},lastBattle:null,updated:Date.now()}}
export function unitAvailable(p,i){return i===0||(i===1&&p.cleared.includes(1))||(i===2&&p.cleared.includes(3))}
export function rank(p){return 1+Math.floor(p.xp/120)}
export function unlocked(p){return Math.min(10,p.cleared.length+1)}
export function upgradeCost(p,i){return 65+p.upgrades[i]*45}
export function upgrade(p,i){let cost=upgradeCost(p,i);if(!Number.isInteger(i)||i<0||i>2||p.upgrades[i]>=10||p.gold<cost)return false;p.gold-=cost;p.upgrades[i]++;return true}
export function reward(p,b){if(!b.result||b.claimed||p.lastBattle===b.id)return null;b.claimed=true;p.lastBattle=b.id;let l=LEVELS[b.level-1],first=!p.cleared.includes(b.level),win=b.result==='win';let gold=win?l.gold+(first?40:0):12,xp=win?l.xp:8;p.gold+=gold;p.xp+=xp;let item=null;if(win){p.wins[b.level-1]++;if(first){p.cleared.push(b.level);p.cleared.sort((a,b)=>a-b)}item=p.wins[b.level-1]%2===0?'crate':'medkit';p.items[item]++}return {gold,xp,first:first&&win,item,win}}
export const LANES=['上路','中路','下路'];
export const COVER_REDUCTION=.6;
let uid=0;
export class Battle{
 constructor(level,p,id=globalThis.crypto?.randomUUID?.()||String(Date.now())){
  this.id=id;this.level=level;this.profile=structuredClone(p);this.time=0;this.supply=70;
  this.base=[500,LEVELS[level-1].base];this.posts=[[167,166,167],Array(3).fill(Math.round(LEVELS[level-1].base*.65))];this.maxPosts=this.posts.map(a=>[...a]);this.base=this.posts.map(a=>a.reduce((n,v)=>n+v,0));this.maxBase=[...this.base];this.units=[];this.effects=[];this.cooldowns=[0,0,0];
  this.enemyClock=2;this.enemyIndex=0;this.result=null;this.paused=false;this.kills=0;this.itemCooldown=0;this.usedItems={medkit:0,crate:0};this.claimed=false;
  this.covers=LANES.flatMap((_,lane)=>[0,1].map(side=>({id:lane*2+side,lane,side,x:side?1000-[420,450,410][lane]:[420,450,410][lane],hp:120,maxHp:120,occupant:null})));
  this.lanePattern=level<=2?[1,1,0,1,2]:level<=5?[0,1,2,1,0,2]:[2,0,1,2,1,0];
 }
 spawn(type,side=0,lane=1){
  const c=UNITS[type];if(!c||![0,1].includes(side)||!Number.isInteger(lane)||lane<0||lane>2||this.result||this.paused)return false;
  const group=this.units.filter(u=>u.side===side&&u.hp>0),onLane=group.filter(u=>u.lane===lane);
  if(group.length>=18||onLane.length>=6||onLane.some(u=>u.type===type&&Math.abs(u.x-(side?910:90))<45))return false;
  if(side===0&&(!unitAvailable(this.profile,type)||this.cooldowns[type]>0||this.supply<c.cost))return false;
  if(side===0){this.supply-=c.cost;this.cooldowns[type]=c.cd}
  const scale=side?LEVELS[this.level-1].enemyScale:1+this.profile.upgrades[type]*.14+(rank(this.profile)-1)*.025;
  this.units.push({id:uid++,type,side,lane,x:side?910:90,hp:c.hp*scale,maxHp:c.hp*scale,atk:c.atk*scale,clock:.1,flash:0,walking:true,coverId:null,coverWait:0,passedCover:false});return true;
 }
 useItem(type){if(!['medkit','crate'].includes(type)||this.result||this.paused||this.itemCooldown>0||this.profile.items[type]-this.usedItems[type]<=0)return false;this.usedItems[type]++;this.itemCooldown=5;if(type==='medkit'){this.posts[0]=this.posts[0].map((hp,i)=>hp<=0?0:Math.min(this.maxPosts[0][i],hp+140/3));this.base[0]=this.posts[0].reduce((n,v)=>n+v,0);this.units.filter(u=>!u.side).forEach(u=>u.hp=Math.min(u.maxHp,u.hp+70))}else this.supply=Math.min(160,this.supply+65);return true}
 releaseCover(u){if(u.coverId!==null){const c=this.covers[u.coverId];if(c?.occupant===u.id)c.occupant=null;u.coverId=null}}
 damage(attacker,target){
  let damage=attacker.atk,absorbed=0,broken=false;const cover=target.coverId!==null?this.covers[target.coverId]:null;
  const frontal=target.side===0?attacker.x>target.x:attacker.x<target.x;
  if(cover&&cover.hp>0&&attacker.type!==0&&frontal){absorbed=Math.min(cover.hp,damage*COVER_REDUCTION);cover.hp-=absorbed;damage-=absorbed;if(cover.hp<=.001){cover.hp=0;broken=true;this.releaseCover(target)}}
  target.hp-=damage;target.flash=.1;
  this.effects.push({x:attacker.x,to:target.x,lane:target.lane,side:attacker.side,type:attacker.type,life:.23,damage:Math.round(damage),covered:absorbed>0,broken});
  if(target.hp<=0)this.releaseCover(target);return {damage,absorbed,broken};
 }
 step(dt){
  if(this.result||this.paused)return;dt=Math.max(0,Math.min(dt,.1));this.time+=dt;this.supply=Math.min(160,this.supply+7*dt);this.cooldowns=this.cooldowns.map(v=>Math.max(0,v-dt));this.itemCooldown=Math.max(0,this.itemCooldown-dt);
  this.enemyClock-=dt;if(this.enemyClock<=0){const l=LEVELS[this.level-1],n=this.enemyIndex++;let lane=this.lanePattern[n%this.lanePattern.length];if(this.posts[0][lane]<=0)lane=this.posts[0].findIndex(hp=>hp>0);if(lane>=0)this.spawn(l.pattern[n%l.pattern.length],1,lane);this.enemyClock=l.interval*Math.max(.65,1-this.time/350)}
  for(const cover of this.covers){if(cover.occupant!==null&&!this.units.some(u=>u.id===cover.occupant&&u.hp>0&&u.coverId===cover.id))cover.occupant=null}
  const groups=LANES.map((_,lane)=>this.units.filter(u=>u.lane===lane&&u.hp>0));
  for(const laneUnits of groups){
   const ordered=[...laneUnits].sort((a,b)=>a.side-b.side||(a.side?a.x-b.x:b.x-a.x));
   for(const u of ordered){
    if(u.hp<=0)continue;const c=UNITS[u.type],dir=u.side?-1:1;u.clock-=dt;u.flash=Math.max(0,u.flash-dt);
    let target=null,dist=Infinity;for(const v of laneUnits){if(v.hp<=0||v.side===u.side)continue;const d=Math.abs(v.x-u.x);if(d<dist){dist=d;target=v}}
    const ownCover=this.covers[u.lane*2+u.side],stand=ownCover.x-dir*20;
    if(u.coverId!==null&&ownCover.hp<=0)this.releaseCover(u);
    if(u.coverId!==null){if(dist>c.range){u.coverWait+=dt;if(u.coverWait>3){this.releaseCover(u);u.passedCover=true}}else u.coverWait=0}
    const canTake=u.type>0&&!u.passedCover&&ownCover.hp>0&&(ownCover.occupant===null||ownCover.occupant===u.id)&&(stand-u.x)*dir>=-2&&dist>45;
    const approachingCover=canTake&&u.coverId===null;
    if(approachingCover&&Math.abs(stand-u.x)<=c.speed*dt+1){u.x=stand;u.coverId=ownCover.id;ownCover.occupant=u.id;u.coverWait=0}
    const baseX=u.side?65:935,atBase=Math.abs(baseX-u.x)<=c.range;
    let move=u.coverId===null&&((approachingCover&&Math.abs(stand-u.x)>1)||(dist>c.range&&!atBase));
    if(move){let step=c.speed*dt;const sameFile=laneUnits.filter(v=>v.hp>0&&v.side===u.side&&(v.type===0)===(u.type===0)&&(v.x-u.x)*dir>0);for(const v of sameFile)step=Math.min(step,Math.max(0,(v.x-u.x)*dir-52));if(approachingCover)step=Math.min(step,Math.max(0,(stand-u.x)*dir));u.x+=dir*step;u.walking=step>0.01}else u.walking=false;
    // A moving soldier first reaches cover. Queued shooters can still fire in range.
    if(!u.walking&&u.clock<=0){if(target&&dist<=c.range){u.clock=c.rate;this.damage(u,target)}else if(atBase&&this.posts[1-u.side][u.lane]>0){u.clock=c.rate;this.posts[1-u.side][u.lane]=Math.max(0,this.posts[1-u.side][u.lane]-u.atk);this.effects.push({x:u.x,to:baseX,lane:u.lane,side:u.side,type:u.type,life:.23,damage:Math.round(u.atk),covered:false})}}
    if((u.x-stand)*dir>2&&u.coverId===null)u.passedCover=true;
   }
  }
  this.units=this.units.filter(u=>{if(u.hp<=0){this.releaseCover(u);if(u.side)this.kills++;return false}return true});this.effects=this.effects.filter(e=>(e.life-=dt)>0).slice(-24);
  this.base=this.posts.map(a=>a.reduce((n,v)=>n+v,0));if(this.base[0]<=0)this.result='lose';else if(this.base[1]<=0)this.result='win';else if(this.time>=180)this.result='lose';
 }
}
