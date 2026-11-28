// Only the latest committed settlement is retained. This is a receipt, never a
// command to restore an army or grant resources.
import {battleHonorXp,validateBattleHonors} from './expedition-honors.js';
import {validVeteranRecord, veteranExperienceBonus} from './expedition-veterans.js';
import {regionDefinition} from './regions/registry.js';
import {UNITS} from './game.js';
const uint=(value,max=1e9)=>Number.isSafeInteger(value)&&value>=0&&value<=max;
const resources=['gold','food','xp','materials','spirit'];
export function makeBattleReport(encounter,outcome,loot,day,growth=new Map(),honors,veterans=new Map()){
 const returned=new Map(outcome.survivors.map(row=>[row.type,row.count]));
 const rows=encounter.army.map(row=>({type:row.type,level:row.level,skill:row.skill,initial:row.count,survivors:returned.get(row.type)||0,...growth.get(row.type),...(veterans.has(row.type)?{veteran:{...veterans.get(row.type)}}:{})}));
 return {version:1,region:encounter.region??'valley',kind:encounter.kind,targetId:encounter.targetId,
  day,enemyCount:encounter.enemyCount,difficulty:encounter.difficulty,terrain:encounter.terrain,
  initial:rows.reduce((sum,row)=>sum+row.initial,0),survivors:rows.reduce((sum,row)=>sum+row.survivors,0),
  loot:Object.fromEntries(resources.map(key=>[key,loot[key]||0])),rows,...(honors?{honors}:{})};
}
export function validateBattleReport(report){
 if(!report||report.version!==1||!regionDefinition(report.region)||!['fort','patrol','event','frontier'].includes(report.kind)||
  typeof report.targetId!=='string'||report.targetId.length>80||!/^[a-z0-9-]+$/.test(report.targetId)||
  !uint(report.day)||report.day<1||!uint(report.enemyCount,1000)||!uint(report.difficulty,80)||
  !['plain','forest','bridge'].includes(report.terrain)||!uint(report.initial,1000)||!uint(report.survivors,report.initial)||
  !report.loot||Object.keys(report.loot).length!==resources.length||!resources.every(key=>uint(report.loot[key]))||
  !Array.isArray(report.rows)||!report.rows.length||report.rows.length>UNITS.length)return false;
 if(report.honors!==undefined&&!validateBattleHonors(report.honors,report))return false;
 const victoryXp=Math.round((12+2*report.difficulty)*(100+battleHonorXp(report.honors))/100);
 const seen=new Set();let initial=0,survivors=0;
 for(const row of report.rows){if(!row||!uint(row.type,UNITS.length-1)||seen.has(row.type)||!uint(row.level,80)||row.level<1||!uint(row.skill,10)||!uint(row.initial,1000)||row.initial<1||!uint(row.survivors,row.initial))return false;
  const veteranBonus=veteranExperienceBonus(row.veteran,victoryXp);
  if(row.veteranXp!==undefined&&(!uint(row.veteranXp,veteranBonus)||row.veteranXp<1||
   row.veteranXp!==row.battleXpGained-victoryXp))return false;
  const maxBattleXp=row.veteranXp?victoryXp+veteranBonus:report.honors?victoryXp:172;
  if((row.battleXpGained!==undefined||row.levelAfter!==undefined)&&
   (!uint(row.battleXpGained,maxBattleXp)||!uint(row.levelAfter,80)||row.levelAfter<row.level||(!row.battleXpGained&&row.levelAfter===row.level)))return false;
  if(row.veteran!==undefined&&(!validVeteranRecord(row.veteran)||row.veteran.wins===0||
   (row.initial===row.survivors&&row.veteran.flawless===0)))return false;
  seen.add(row.type);initial+=row.initial;survivors+=row.survivors;}
 return initial===report.initial&&survivors===report.survivors;
}
export function savedBattleReport(profile){const report=profile?.expedition?.lastSettlement?.report;return validateBattleReport(report)?report:null;}
