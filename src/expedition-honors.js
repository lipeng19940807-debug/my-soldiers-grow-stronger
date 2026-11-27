export const BATTLE_HONORS = Object.freeze({
 elite:{name:'精锐保全',xp:35},
 steady:{name:'稳阵胜敌',xp:15},
 objective:{name:'要地制胜',xp:15},
});
const boundedInt=(n,max)=>Number.isSafeInteger(n)&&n>=0&&n<=max;

export function validBattleTactics(tactics) {
 return tactics&&boundedInt(tactics.controlledObjectives,2)&&
  Array.isArray(tactics.zeroLossSquads)&&tactics.zeroLossSquads.length<=9&&
  tactics.zeroLossSquads.every(slot=>boundedInt(slot,8))&&new Set(tactics.zeroLossSquads).size===tactics.zeroLossSquads.length;
}

export function battleHonors(encounter,outcome) {
 if(outcome.result!=='win'||!outcome.tactics)return undefined;
 const initial=encounter.army.reduce((sum,row)=>sum+row.count,0);
 const survivors=outcome.survivors.reduce((sum,row)=>sum+row.count,0);
 const awards=[];
 if(encounter.enemyCount>=12){
  if(survivors*100>=initial*85)awards.push('elite');
  else if(survivors*100>=initial*70)awards.push('steady');
 }
 const {controlledObjectives,zeroLossSquads}=outcome.tactics;
 if(controlledObjectives>0)awards.push('objective');
 if(!awards.length&&!zeroLossSquads.length)return undefined;
 return {awards,controlledObjectives,zeroLossSquads:[...zeroLossSquads],bonusLoot:{food:0,materials:0,spirit:0}};
}

export function battleHonorXp(honors) {
 return honors?.awards.reduce((sum,id)=>sum+BATTLE_HONORS[id].xp,0)??0;
}

export function addHonorLoot(honors,loot,before) {
 if(!honors)return;
 const bonus={food:honors.awards.includes('elite')?Math.floor(loot.food*.15):0,
  materials:honors.awards.includes('objective')?2:0,spirit:honors.awards.includes('objective')?1:0};
 for(const key of Object.keys(bonus)){
  honors.bonusLoot[key]=Math.min(bonus[key],Math.max(0,1e9-before[key]-loot[key]));
  loot[key]+=honors.bonusLoot[key];
 }
}

export function validateBattleHonors(honors,report) {
 if(!validBattleTactics(honors)||!Array.isArray(honors.awards)||
    new Set(honors.awards).size!==honors.awards.length||
    !honors.awards.every(id=>typeof id==='string'&&Object.hasOwn(BATTLE_HONORS,id)))return false;
 const ratio=report.survivors*100/report.initial;
 const expected=report.enemyCount<12?null:ratio>=85?'elite':ratio>=70?'steady':null;
 if(honors.awards.includes('elite')!==(expected==='elite')||honors.awards.includes('steady')!==(expected==='steady')||
    honors.awards.includes('objective')!==(honors.controlledObjectives>0))return false;
 const loot=honors.bonusLoot;
 if(!loot||!boundedInt(loot.food,report.loot.food))return false;
 const maxFood=honors.awards.includes('elite')?Math.floor((report.loot.food-loot.food)*.15):0;
 return loot.food<=maxFood&&
  boundedInt(loot.materials,honors.controlledObjectives?Math.min(2,report.loot.materials):0)&&
  boundedInt(loot.spirit,honors.controlledObjectives?Math.min(1,report.loot.spirit):0)&&
  honors.zeroLossSquads.length<=report.survivors&&(honors.awards.length>0||honors.zeroLossSquads.length>0);
}
