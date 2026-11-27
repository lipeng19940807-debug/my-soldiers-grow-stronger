import {UNITS,unitDisplayName} from './game.js';
import {NORTH} from './region-north.js';
import {armySummary,encounterArmy,FRONTIER,WORLD} from './expedition.js';
import {MEDIC_HEALING_WINDOW,MEDIC_HEALING_FLOOR} from './field-healing.js';

// UI-only facts. This module never estimates victory or mutates a roster.
// Roles describe battlefield jobs, not FieldBattle's internal attack flags:
// the short-reaching iron spear is frontline even though its base range is 61.
const healers=new Set(['herbalist','spiritMedic']);
const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
const round=n=>Math.round(n*10)/10;
const medicConcentration=`同一目标 ${MEDIC_HEALING_WINDOW} 秒内连续接受筑基灵医治疗时，治疗量递减，最低为原治疗量的 ${Math.round(MEDIC_HEALING_FLOOR*100)}%`;
export function intelRole(type){
 const unit=UNITS[type];
 if(!unit)return null;
 return type===6||healers.has(unit.treeRole)?'healing':unit.range>65?'ranged':'frontline';
}

// Describe innate actions only. Player research changes neither these descriptions nor enemy effects.
export function enemyFieldAbility(type){
 const role=UNITS[type]?.treeRole;
 const actual={axe:'连续命中造成短暂硬直',sling:'远程持续压制',qiGuard:'集结冲锋时获得短时护气',herbalist:'靠近有效掩体时治疗受伤友军',spear:'静止架矛时减轻正面冲锋',hammer:'重击敌方木掩体',bow:'快速远程射击',qiSword:'短冲支援附近受压友军',bronzeSword:'周期性格挡近战并加速反击',bronzeShield:'护盾吸收部分远程伤害，可与附近低护盾友军换位',crossbow:'削减护盾，对有护盾目标增伤',talisman:'给附近掩护或撤退中的友军施加护气',ironSpear:'静止架枪时抵挡正面冲锋',cavalry:'集结冲锋时增伤，冲锋后回队重整',flyingSword:'远程飞剑无视低掩体',spiritMedic:'治疗附近受伤友军并施加护气；'+medicConcentration};
 return actual[role]||['近战突击','远程投石','护盾吸收部分远程伤害，耐久可耗尽','灵力穿透部分掩体减伤','高速远程连射','对远程兵伤害提高','优先治疗附近受伤友军','攻击溅射附近敌军','连续命中造成短暂硬直','重击敌方木掩体','静止架矛时减轻冲锋','携带有限投矛，用尽后近战','远程持续压制','快速远程射击'][type]||'按兵种基础属性作战';
}

export function armyIntel(rows=[],{profile={},enemy=false}={}){
 const roster=rows.filter(r=>Number.isInteger(r.type)&&UNITS[r.type]&&count(r.count)).map(r=>({type:r.type,name:enemy?UNITS[r.type].name:unitDisplayName(profile,r.type),count:count(r.count),level:r.level,role:intelRole(r.type),ability:enemy?enemyFieldAbility(r.type):null}));
 const total=roster.reduce((n,r)=>n+r.count,0),roles={frontline:0,ranged:0,healing:0};
 for(const r of roster)roles[r.role]+=r.count;
 const percentages=Object.fromEntries(Object.entries(roles).map(([role,n])=>[role,total?round(n/total*100):0]));
 return {roster,total,roles,percentages,averageLevel:total?round(roster.reduce((n,r)=>n+r.count*r.level,0)/total):0,minLevel:roster.length?Math.min(...roster.map(r=>r.level)):0,maxLevel:roster.length?Math.max(...roster.map(r=>r.level)):0};
}

/** Use pendingEncounter.army once a battle exists, otherwise actual deployed rows.
 * Enemy composition always comes from the same encounterArmy API as FieldBattle.
 * Warnings are explainable facts plus optional actions, never power/win ratings.
 */
export function frontierIntel(profile,encounter,{playerRows}={}){
 const rows=playerRows??encounter?.army??armySummary(profile).rows.map(r=>({...r,count:r.deployed}));
 const player=armyIntel(rows,{profile}),enemy=armyIntel(encounterArmy(encounter),{enemy:true});
 const tier=encounter.kind==='frontier'?FRONTIER.findIndex(f=>f.difficulty===encounter.difficulty)+1:0;
 const prior=tier>1?encounterArmy({kind:'frontier',...FRONTIER[tier-2]}):[];
 const priorTypes=new Set(prior.map(r=>r.type));
 const newEnemyTypes=tier>1?enemy.roster.filter(r=>!priorTypes.has(r.type)):[];
 const facts=[];
 const add=(id,title,fact,advice,priority=1)=>facts.push({id,title,fact,advice,priority});
 if (encounter.targetId === NORTH.boss.id && encounter.contentVersion !== 1) {
  const full = encounterArmy({...encounter,enemyCount:NORTH.boss.enemyCount});
  const remaining = type => enemy.roster.find(row => row.type === type)?.count ?? 0;
  const removed = type => (full.find(row => row.type === type)?.count ?? 0) - remaining(type);
  if (removed(27) || removed(28)) add('cut-flanks','侧翼增援已削减',
   `已切断 ${removed(27)} 名重甲骑兵与 ${removed(28)} 名御剑兵的增援。`,
   `当前仍有 ${remaining(27)} 名重甲骑兵、${remaining(28)} 名御剑兵。`,5);
  else add('intact-flanks','两翼增援尚在',`要塞有 ${remaining(27)} 名重甲骑兵与 ${remaining(28)} 名御剑兵。`,
   '收复风口关隘或东路军寨可切断一支增援。',5);
 }
 if(!player.total)add('empty-army','尚未编入出征队伍','当前出征 0 人。','先在军队页编入士兵。',5);
 if(player.total&&player.total<enemy.total)add('outnumbered','敌军人数更多',`我军 ${player.total} 人，敌军 ${enemy.total} 人，相差 ${enemy.total-player.total} 人。`,'可先补兵，或重战已胜的较低阶。',4);
 if(player.total&&player.roles.frontline===player.total&&enemy.roles.ranged)add('all-frontline','当前只有近战与长兵',`我军远程火力 0 人；敌军远程火力 ${enemy.roles.ranged} 人。`,'接敌前可能承受远程攻击，可从已解锁兵种中搭配远程火力与治疗。',4);
 if(player.total&&player.averageLevel<enemy.averageLevel)add('lower-level','我军兵种等级偏低',`我军加权平均 ${player.averageLevel} 级，敌军 ${enemy.averageLevel} 级。`,'可在军队页升级兵种。这里只比较兵种等级，未计成长加成。',3);
 if(enemy.roster.some(r=>UNITS[r.type].treeRole==='flyingSword'))add('flying-swords','敌方飞剑越过掩体',`敌军有 ${enemy.roster.filter(r=>UNITS[r.type].treeRole==='flyingSword').reduce((n,r)=>n+r.count,0)} 名御剑兵。`,'低掩体无法减免飞剑伤害，不要把掩体当作全部防护。',3);
 if(player.total&&!player.roles.healing)add('no-healing','队伍未编入治疗兵','当前出征治疗兵 0 人。','可考虑补入已解锁的治疗兵；战斗中的治疗指令仍可使用。',2);
 if(player.total&&player.roles.healing/player.total>=.35)add('healing-share','治疗兵占比较高',`治疗 ${player.roles.healing} 人，占出征队伍 ${player.percentages.healing}%。`,'治疗兵也占首发与后备名额，可检查前排和远程火力是否足够。',3);
 if(enemy.roles.healing)add('enemy-healing','敌军拥有接应治疗',`敌军治疗兵 ${enemy.roles.healing} 人。`,'受伤敌人可能恢复生命；治疗不会使阵亡单位复活。',2);
 facts.sort((a,b)=>b.priority-a.priority);
 const notes=['阵亡会扣除库存，战后不会自动补满。',`每方在场最多 ${WORLD.fieldCap} 人，其余为有限后备。`];
 if(player.roles.healing||enemy.roles.healing)notes.push('治疗只恢复存活单位生命，不复活阵亡士兵。');
 if([...player.roster,...enemy.roster].some(r=>r.type===29))notes.push(medicConcentration+`。从该目标首次受疗起计算固定 ${MEDIC_HEALING_WINDOW} 秒窗口，首疗不减，窗口结束后重置。敌我一致，主动治疗指令不受影响。`);
 return {tier,player,enemy,newEnemyTypes,facts,notes,levelComparisonNote:'等级不含统领、研究与战技加成，不代表战力或胜率。'};
}
