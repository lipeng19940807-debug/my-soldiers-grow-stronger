import {UNITS,rank} from './game.js';
import {civilizationStats,civilizationLearned} from './civilization-battle.js';
import {treeStats,treeGuard} from './tree-battle.js';
import {treeHas} from './tree-progression.js';

const EMPTY_RESEARCH=new Set();
export const expeditionCommanderBonus=p=>Math.min(79,Math.max(0,rank(p)-1))*.025;

// Base stats, civilization and tree research, followed by training, rank and unit level.
export function computeUnitStats(profile,row,side,research=side?EMPTY_RESEARCH:civilizationLearned(profile)){
   const base=UNITS[row.type],nodes=side?EMPTY_RESEARCH:research;
   const c=side?base:treeStats(profile,base,civilizationStats(base,row.type,nodes));
   const upgradeIndex=base.upgrade??(row.type<3?row.type:row.type===3||row.type===6?1:row.type===4||row.type===7?2:0);
   const legacy=side?1:1+(profile.upgrades?.[upgradeIndex]||0)*.14+expeditionCommanderBonus(profile);
   const scale=(1+(row.level-1)*.09)*legacy;
   const guard=row.type===2?100*(nodes.has('P06')?1.12:1)+(nodes.has('S15')?18:0):treeGuard(base,side?{}:profile);
   const rangeCap=row.type===35?320:row.type===34?280:240;
   const rangeBonus=side?0:row.type===30&&treeHas(profile,'T28')?10:row.type===34&&treeHas(profile,'T33')?12:0;
   return {hp:c.hp*scale,maxHp:c.hp*scale,atk:c.atk*scale*(1+(row.skill||0)*.05),range:c.range>65?Math.min(rangeCap,c.range*.7)+rangeBonus:Math.max(19,c.range*.58),speed:Math.max(35,c.speed*.58),rate:c.rate,kind:c.range>65?'ranged':guard>0?'shield':'melee',guard,guardMax:guard,ammo:row.type===11?4:null,ranged:c.range>65};
}
