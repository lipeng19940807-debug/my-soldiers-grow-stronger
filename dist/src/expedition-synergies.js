import {treeHas} from './tree-progression.js';

export const EXPEDITION_SYNERGIES = Object.freeze([
 {id:'shield', nodes:['T16','X15'], name:'灵脉锻盾', effect:'盾卫接受治疗时恢复 12% 最大盾耐久。'},
 {id:'charge', nodes:['T08','X08'], name:'御气破阵', effect:'两名近战即可结阵冲锋。'},
 {id:'objective', nodes:['T04','X16'], name:'符阵固点', effect:'我方控点增益半径扩大至 280。点内到位的守线友军每 2 秒恢复 1.5% 最大生命。'},
 {id:'firearm', nodes:['T26','X26'], name:'灵息装药', effect:'护气或金丹保护生效期间，手铳兵与投弹兵攻击间隔缩短 12%。'},
 {id:'thunderSiege', nodes:['T34','X33'], name:'雷火破垒', effect:'我方轻炮命中受震目标时额外磨损其护盾，同一落点周围工事承受额外 40% 伤害。'},
 {id:'bannerVolley', nodes:['T32','X36'], name:'战旗齐射', effect:'我方线膛兵处于友方旗阵时，射击间隔缩短 10%。'},
]);

export function activeExpeditionSynergies(profile) {
 return EXPEDITION_SYNERGIES.filter(entry=>entry.nodes.every(id=>treeHas(profile,id)));
}

export function expeditionFieldGrowth(profile) {
 return {
  synergies:new Set(activeExpeditionSynergies(profile).map(entry=>entry.id)),
  survey:treeHas(profile,'T04'),
  rallyWard:treeHas(profile,'X04'),
  cover:treeHas(profile,'T10'),
  chargeBurst:treeHas(profile,'X08'),
  kite:treeHas(profile,'B07'),
  controlRange:treeHas(profile,'T17'),
  rescueWard:treeHas(profile,'X14'),
  rallyCooldown:treeHas(profile,'B12'),
  brace:treeHas(profile,'T21'),
  chargeDuration:treeHas(profile,'T23'),
  healWard:treeHas(profile,'B19'),
  cannonWorkshop:treeHas(profile,'B22'),
  bannerGround:treeHas(profile,'B24'),
 };
}

export function applyFieldWard(battle, unit, seconds) {
 unit.qiUntil=Math.max(unit.qiUntil||0,battle.time+seconds);
 battle.event('aegis',unit);
}

export const isFieldShield = unit => unit.kind==='shield';
export const isAtHoldPost = (unit,order) => order?.kind==='hold'&&!unit.walking&&
 unit.tactic!=='charge'&&unit.tactic!=='wounded'&&unit.tactic!=='retreat'&&unit.tactic!=='rescue'&&
 (order.x-unit.x)**2+(order.y-unit.y)**2<=135**2;
