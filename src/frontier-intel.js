import {UNITS,unitDisplayName} from './game.js';
import {DESERT,desertRegionEngine} from './region-desert.js';
import {regionState} from './regions/registry.js';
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
 const chapterFive={
  handgun:'短射程高威力，开火后需要较长时间换弹',
  grenadier:'投弹能越过低掩体，落点溅射相邻士兵',
  goldGuard:'接敌时给自己和邻近友军一次金丹保护',
  flameTalisman:'先标记落点，0.65 秒后引燃，命中附带燃烧',
 };
 const chapterSix={
  rifle:'远距齐射，对护盾与静止目标伤害更高',
  fieldGun:'架设后高弧轰击工事并击退轻兵',
  stormCaller:'雷击向相邻敌人传导，最多再命中两名',
  bannerGuard:'移动战旗光环减轻邻近友军硬直并加快夺旗',
 };
 return chapterSix[role]||chapterFive[role]||actual[role]||['近战突击','远程投石','护盾吸收部分远程伤害，耐久可耗尽','灵力穿透部分掩体减伤','高速远程连射','对远程兵伤害提高','优先治疗附近受伤友军','攻击溅射附近敌军','连续命中造成短暂硬直','重击敌方木掩体','静止架矛时减轻冲锋','携带有限投矛，用尽后近战','远程持续压制','快速远程射击'][type]||'按兵种基础属性作战';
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
 const prior=tier>1?encounterArmy({kind:'frontier',id:encounter.id,frontierRoster:encounter.frontierRoster,...FRONTIER[tier-2]}):[];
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
 if(encounter.targetId===DESERT.boss.id){
  const state=regionState(profile.expedition,'desert');
  const reduction=DESERT.boss.enemyCount-encounter.enemyCount;
  const convoy=state?desertRegionEngine.targetFor(state,'fort',DESERT.boss.id)?.supplyReduction??0:0;
  add('desert-supply','赤沙天关的后勤',`本场守军 ${encounter.enemyCount} 人，已削减 ${reduction} 人${convoy?`，含辎重 ${convoy} 人`:''}。`,
   '先拦辎重队，再收复盐脊关、灰炬寨，可减少天关守军。',5);
 }
 const enemyCount=type=>enemy.roster.find(row=>row.type===type)?.count??0;
 if(enemyCount(30))add('handgun-reload','利用手铳换弹空当',`敌军有 ${enemyCount(30)} 名手铳兵，射程较短，齐射后换弹慢。`,
  '让盾卫在前承受首轮，随后用侧翼接近；长射程小队可在铳口之外持续压制。',6);
 if(enemyCount(31))add('grenade-cover','投弹可越过低掩体',`敌军有 ${enemyCount(31)} 名投弹兵，爆弹会溅射落点周围。`,
  '把两组小队布在不同位置，避免扎堆在同一段矮墙后；接敌后可选中小队，点空地让该队散开。',6);
 if(enemyCount(33))add('flame-warning','看到焰符落点就移位',`敌军有 ${enemyCount(33)} 名焰符师，标记落点 0.65 秒后引燃。`,
  '预先拉开小队间距，出现标记时选中受威胁小队，点标记外的空地移队，再让另一队补位。',6);
 if(enemyCount(32))add('gold-protection','金丹可挡首轮重击',`敌军有 ${enemyCount(32)} 名金丹护卫，可给邻近友军短时保护。`,
  '先用持续火力消耗保护，再把冲锋与高伤害攻击用在护持已消耗的目标上。',6);
 if(enemyCount(35))add('field-gun-setup','趁轻炮架设时逼近','炮组停稳架设后可越过低掩体轰击工事。',
  '避开中路的直达落点，派机动小队从坚地逼近，迫使炮组移动。',6);
 if(enemyCount(36))add('chain-lightning','拉开队形防连锁雷击','近距离扎堆会使雷击传给相邻单位。',
  '让各小队分别站在不同旗点或通道，给负责接应的队伍留出距离。',6);
 if(enemyCount(37))add('enemy-banner','提防旗阵守点','旗阵卫在附近时，守军能更快稳定占旗。',
  '用远程压迫旗阵卫，或调去人数优势更大的另一侧争旗。',6);
 if(!player.total)add('empty-army','尚未编入出征队伍','当前出征 0 人。','先在军队页编入士兵。',7);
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

export function visibleIntelFacts(facts){
 const tactics=facts.filter(fact=>fact.priority===6);
 return tactics.length?[...facts.filter(fact=>fact.priority!==6).slice(0,2),...tactics].sort((a,b)=>b.priority-a.priority):facts.slice(0,2);
}
