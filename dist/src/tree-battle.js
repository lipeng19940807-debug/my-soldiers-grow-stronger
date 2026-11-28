import {chapter6BannerNearby} from './chapter6-battle.js';
import {visitFieldNeighbors} from './field-spatial.js';
import {isAtHoldPost, isFieldShield} from './expedition-synergies.js';
import {effectiveSquadOrder} from './field-command.js';
import {treeHas} from './tree-progression.js';
// Stable new IDs 14–37. Old IDs 0–13 are never remapped.
const specs=[
 ['石斧兵','近战 · 破势',28,156,29,37,98,.98,1.8,'重劈削架势，便于队友接近','axe',0],
 ['绳索投石手','远程 · 压制',37,84,20,292,76,1.15,2.2,'在盾卫后方持续远程压制','sling',1],
 ['引气卫','护阵 · 护气',43,225,18,38,76,1.1,2.8,'与队友结阵时获得短时护气','qiGuard',2],
 ['草药师','治疗 · 掩体接应',48,100,10,178,83,1.6,3.8,'在掩体后为低血队友敷药','herbalist',1],
 ['石矛兵','长兵 · 挡冲',40,176,27,52,87,1.02,2.4,'静止架矛，抵挡正面冲锋','spear',0],
 ['石槌兵','重器 · 拆掩体',48,225,38,41,67,1.5,3.1,'优先砸毁阻路的木掩体','hammer',0],
 ['短弓手','远程 · 快射',42,94,23,285,85,.85,2.5,'快速平射，适合与守阵兵配合','bow',1],
 ['御气剑徒','修仙 · 近卫支援',49,160,29,42,115,.85,3.2,'短冲支援附近受压队友','qiSword',0],
 ['青铜剑士','近战 · 格挡反击',52,210,35,41,94,.86,3,'格挡后向近处敌人快速反击','bronzeSword',0],
 ['青铜盾卫','防御 · 换位',58,330,21,40,65,1.12,3.6,'承受正面冲击并替换低耐久盾卫','bronzeShield',2],
 ['重弩手','远程 · 破甲',61,112,48,335,69,1.7,4,'蓄力穿透单个护甲目标','crossbow',1],
 ['护符阵师','修仙 · 护符',56,140,23,230,81,1.35,3.8,'为撤退或掩体后的队友施加护符','talisman',1],
 ['铁枪卫','长兵 · 断冲',63,286,36,61,78,1.1,3.5,'架枪中断正面冲锋并稳住防线','ironSpear',2],
 ['重甲骑兵','骑战 · 集结冲锋',80,370,42,43,128,1.25,5,'集结后冲锋，结束后回队列阵','cavalry',0],
 ['御剑兵','修仙 · 越掩体',72,148,42,315,90,1.3,4.5,'飞剑绕过低掩体后收回蓄力','flyingSword',1],
 ['筑基灵医','修仙 · 接应治疗',73,165,17,230,89,1.35,4.8,'优先治疗撤退队友并施加护气','spiritMedic',1],
 ['手铳兵','火器 · 单发',78,115,65,250,75,2.1,2.1,'短射程高单发，慢速换弹','handgun',1],
 ['投弹兵','火器 · 爆弹',86,105,30,290,70,2.5,2.5,'爆弹越低掩体，半径42内最多3敌；副目标35%伤害','grenadier',1],
 ['金丹护卫','修仙 · 重击缓冲',84,310,24,40,72,1.35,8,'每战一次保护自己和70内最多3友军，8秒内首次重击减伤20%，同战不重复受护','goldGuard',2],
 ['焰符师','修仙 · 延时灵焰',88,125,26,290,78,2.2,2.2,'0.65秒后半径45内最多3敌受焰，移动可避开；燃烧2秒且全来源不叠层','flameTalisman',1],
 ['线膛兵','火器 · 远射破甲',94,142,63,394,71,1.9,2.5,'远距齐射，对静止目标增伤并磨损护盾','rifle',1],
 ['轻炮组','火器 · 架炮破垒',116,155,59,460,63,3.05,4.5,'站稳架炮后曲射破坏工事，震退轻步兵','fieldGun',1],
 ['引雷兵','修仙 · 连锁雷击',99,145,42,328,80,2.05,3.8,'命中后向85内最多2个相邻目标传导雷击','stormCaller',1],
 ['旗阵卫','修仙 · 战旗护阵',103,349,24,53,75,1.24,4.7,'110内友军抗硬直并加快占点，旗阵效果不叠加','bannerGuard',2]
];
export const TREE_UNITS=specs.map(([name,role,cost,hp,atk,range,speed,rate,cd,ability,treeRole,upgrade],i)=>({name,role,cost,hp,atk,range,speed,rate,cd,ability,treeRole,upgrade,treeId:'U'+String(i+1).padStart(2,'0')}));
export const TREE_MOTIONS=TREE_UNITS.map(u=>{
 const kinds={axe:'club',sling:'throw',qiGuard:'shield',herbalist:'spirit',spear:'stab',hammer:'club',bow:'arrow',qiSword:'stab',bronzeSword:'stab',bronzeShield:'shield',crossbow:'arrow',talisman:'spirit',ironSpear:'stab',cavalry:'stab',flyingSword:'flyingSword',spiritMedic:'spirit',handgun:'shot',grenadier:'bomb',goldGuard:'shield',flameTalisman:'spirit',rifle:'shot',fieldGun:'bomb',stormCaller:'spirit',bannerGuard:'shield'};
 const kind=kinds[u.treeRole],ranged=u.range>65;
 return {kind,windup:kind==='arrow'?.16:.13,duration:kind==='flyingSword'?.65:.42,...(ranged?{speed:kind==='arrow'?830:600,minFlight:.1,maxFlight:.65,arc:kind==='throw'?58:kind==='flyingSword'?38:14,high:kind==='flyingSword'}:{})};
});
export const CHAPTER_LEVELS=[[1,2,3],[4,5],[6,7,8],[9,10]];
export const chapterForLevel=id=>CHAPTER_LEVELS.findIndex(list=>list.includes(id));
export const CHAPTER_GOALS=['守住山口，选择科技或修仙起步，招募第一名专属兵。','石矛挡冲、石槌拆掩体，或御气剑徒支援侧翼。','青铜盾阵与重弩火力配合，护符保护撤出的伤员。','铁枪阻冲、铁骑集结，御剑越过低掩体。'];
export function treeStats(p,c,stats){
 if(!p.tree)return stats;
 const s={...stats},h=id=>treeHas(p,id),physical=!['qiGuard','herbalist','qiSword','talisman','flyingSword','spiritMedic','goldGuard','flameTalisman','stormCaller','bannerGuard'].includes(c.treeRole);
 if(physical){if(h('T02'))s.atk*=1.03;if(h('T07'))s.atk*=1.04;if(h('T15'))s.atk*=1.05;if(h('T20'))s.atk*=1.06;if(h('T22'))s.hp*=1.08}
 else {if(h('X01'))s.hp*=1.03;if(h('X06'))s.atk*=1.04;if(h('X12'))s.hp*=1.05;if(h('X19'))s.hp*=1.09;if(h('X24'))s.atk*=1.06}
 if(c.treeRole==='rifle'&&h('T32'))s.rate*=.95;
 if(h('T06')&&physical)s.rate*=.96;if(h('T12')&&physical)s.rate*=.96;
 return s;
}
export function treeSupplyRate(p){return 7+(treeHas(p,'T24')?.6:0)+(treeHas(p,'X12')?.3:0)}
export function treeReward(p,level,first){return {materials:(treeHas(p,'T01')?1:0)+(treeHas(p,'T13')?2:0)+(treeHas(p,'T19')?2:0),spirit:(first?12:4)+Math.floor((level-1)/3)+(treeHas(p,'X02')?1:0)+(treeHas(p,'X13')?2:0)}}
export function treeGuard(c,p){return c.treeRole==='bronzeShield'?150+(treeHas(p,'T16')?25:0)+(treeHas(p,'B10')?20:0):c.treeRole==='ironSpear'?65:c.treeRole==='goldGuard'?70:c.treeRole==='bannerGuard'?78:0}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function treeDamage(b,a,t,damage){
 const role=b.unitDefinitions[t.type]?.treeRole,ar=b.unitDefinitions[a.type]?.treeRole;
 if(t.qiUntil>b.time)damage*=.78;
 if(role==='bronzeSword'&&!a.ranged&&(t.parryReady||0)<=b.time){damage*=.65;t.parryReady=b.time+5;t.clock=0;b.event('parry',t)}
 if(['spear','ironSpear'].includes(role)&&!t.walking&&a.tactic==='charge'&&(a.x-t.x)*(t.side?-1:1)>0){damage*=role==='ironSpear'?.5:.7;const live=b.byId?.get(a.id)??b.units.find(u=>u.id===a.id);if(live){live.stagger=treeStagger(b,live,.55);live.tactic='advance';live.chargeBurst=false}b.event('brace',t)}
 if(ar==='crossbow'&&t.guard>0){t.guard=Math.max(0,t.guard-18);damage*=1.12}
 if(ar==='axe'){t.poise=(t.poise||0)+5;if(t.poise>=10){t.stagger=treeStagger(b,t,.35);t.poise=0;b.event('stagger',t)}}
 if(ar==='cavalry'&&a.tactic==='charge')damage*=1.35;
 if(!t.side&&treeHas(b.profile,'X22')&&!t.treeFirstGuard){damage*=.8;t.treeFirstGuard=true;b.event('aegis',t)}
 return damage;
}
// Select by stable unit ID so an index rebuild cannot change a simultaneous choice.
function findAlly(b, source, radius, qualifies) {
 let chosen = null;
 visitFieldNeighbors(b, source.side, source, radius, ally => {
  if (ally !== source && (!chosen || ally.id < chosen.id) && qualifies(ally)) chosen = ally;
 });
 return chosen;
}
const canReceiveTalisman = unit => ['retreat','cover','wounded','rescue','kite','ambush'].includes(unit.tactic);
const needsShieldRelief = unit => unit.guardMax && unit.guard < unit.guardMax * .25 &&
 unit.rescueId == null && unit.rescuerId == null;

export function treeTick(b, dt) {
 const research = b.profile.tree;
 const regen = research && treeHas(b.profile,'X05');
 const extendedQi = research && treeHas(b.profile,'X07');
 const shareQi = research && treeHas(b.profile,'X10');
 const shareRadius = shareQi && treeHas(b.profile,'X16') ? 100 : 65;
 const longTalisman = research && treeHas(b.profile,'X17');
 for (const u of b.units) {
  if (u.hp <= 0) continue;
  u.treeNow = b.time;
  const role = b.unitDefinitions[u.type]?.treeRole;
  if (!u.side && regen && b.time - (u.lastThreat || 0) > 3) u.guard = Math.min(u.guardMax,u.guard + dt * 3);
  const qiDuration = !u.side && extendedQi ? 4 : 3;
  if (role === 'qiGuard' && ['rally','shout','charge'].includes(u.tactic) && (u.qiReady || 0) <= b.time) {
   u.qiSourceUntil = b.time + qiDuration;
   u.qiUntil = Math.max(u.qiUntil||0,u.qiSourceUntil);
   u.qiReady = b.time + 12;
   b.event('aegis',u);
  }
  if (role === 'talisman' && (u.qiReady || 0) <= b.time) {
   const ally = findAlly(b,u,!u.side && longTalisman ? 230 : 160,canReceiveTalisman);
   if (ally) {
    ally.qiSourceUntil = b.time + qiDuration;
    ally.qiUntil = Math.max(ally.qiUntil||0,ally.qiSourceUntil);
    u.qiReady = b.time + 5;
    b.event('aegis',ally);
   }
  }
  if (!u.side && shareQi && u.qiSourceUntil > b.time) {
   visitFieldNeighbors(b,0,u,shareRadius,ally => {
    if (ally !== u) ally.qiUntil = Math.max(ally.qiUntil || 0,Math.min(u.qiSourceUntil,b.time + .18));
   });
  }
  if (role === 'qiSword' && (u.dashReady || 0) <= b.time) {
   const ally = findAlly(b,u,190,v => b.time - (v.lastThreat ?? -Infinity) < 1 && dist(v,u) > 50);
   if (ally) {
    u.escortId = u.treeSupport = ally.id;
    u.escortUntil = b.time + 1.2;
    u.dashReady = b.time + 8;
    b.event('assist',u);
   }
  }
  if (role === 'bronzeShield' && (u.swapReady || 0) <= b.time && u.guard > u.guardMax * .65 &&
      u.rescueId == null && u.rescuerId == null) {
   const ally = findAlly(b,u,64,v => (v.swapReady || 0) <= b.time && needsShieldRelief(v));
   if (ally && !b.covers.some(c => c.hp > 0 && dist(c,u) < 42)) {
    [u.x,ally.x] = [ally.x,u.x];
    [u.y,ally.y] = [ally.y,u.y];
    b.spatial?.move(u);
    b.spatial?.move(ally);
    u.swapReady = ally.swapReady = b.time + 8;
    b.event('swap',u);
   }
  }
  if (role === 'cavalry') {
   if (u.tactic === 'charge') u.treeCharged = true;
   else if (u.treeCharged && u.tactic === 'advance') {
    u.treeCharged = false;
    u.waypoint = {x:u.side ? Math.min((b.width ?? 1600) - 110,u.x + 70) : Math.max(110,u.x - 70),y:u.rallyCenter?.y ?? u.y};
    b.event('reform',u);
   }
  }
 }
}
export function treeHealingTarget(b,u){
 const role=b.unitDefinitions[u.type]?.treeRole;
 if(!['herbalist','spiritMedic'].includes(role))return null;
 if(role==='herbalist'&&!b.covers.some(c=>c.hp>0&&dist(c,u)<85))return null;
 const radius=role==='spiritMedic'?250:190;
 let best=null,score=-Infinity;
 visitFieldNeighbors(b,u.side,u,radius,(v,d2)=>{
  if(v===u||v.maxHp-v.hp<8||d2>=radius*radius)return;
  const value=(['retreat','wounded'].includes(v.tactic)?2:0)+(1-v.hp/v.maxHp);
  if(value>score||(value===score&&v.id<best.id)){score=value;best=v}
 });
 return best;
}
export function treeHealAmount(b,u){const r=b.unitDefinitions[u.type]?.treeRole;return (r==='spiritMedic'?42:r==='herbalist'?22:25)*(!u.side&&treeHas(b.profile,'X09')?1.15:1)}
export function treeAfterHeal(b,source,target){if(!source.side&&treeHas(b.profile,'X15')||b.unitDefinitions[source.type]?.treeRole==='spiritMedic'){target.qiUntil=Math.max(target.qiUntil||0,b.time+2);b.event('aegis',target)}}

// Shared hit-stun rule; only the four named cultivation troops receive X26.
export function treeStagger(b,u,seconds){
 const banner=chapter6BannerNearby(b,u)?.75:1;
 if(u.side!==0)return seconds*banner;
 const role=b.unitDefinitions[u.type]?.treeRole;
 const cultivation=treeHas(b.profile,'X26')&&['qiSword','flyingSword','goldGuard','flameTalisman'].includes(role);
 const braced=b.fieldGrowth?.brace&&(isFieldShield(u)||role==='spear')&&isAtHoldPost(u,effectiveSquadOrder(b,u));
 return seconds*banner*(cultivation?.85:1)*(braced?.9:1);
 }
