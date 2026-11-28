import {formationEncounterKey,recordFormationDraft,validFormationDraft} from './formation-draft.js';
import {addHonorLoot,battleHonors,battleHonorXp,validBattleTactics} from './expedition-honors.js';
import {recordVeteranVictory, validVeteranRecord, veteranExperienceBonus} from './expedition-veterans.js';
import {makeBattleReport,validateBattleReport} from './expedition-report.js';
import {NORTH,defaultNorth} from './region-north.js';
import {activeRegionId,regionEngine,regionDefinition,regionState,setRegionState,createRegionRoutes,regionalLevelCap,validateRegions} from './regions/registry.js';
import {treeHas} from './tree-progression.js';
import {UNITS,unitAvailable} from './game.js';
import {EXPEDITION_FIELD_CAP} from './field-geometry.js';
// First-stage balance, including the total roster cap, is provisional and configurable here.
// fieldCap limits simultaneous battlefield units; deployed can include a finite reserve queue.
// World days use active simulation time only.
export const WORLD=Object.freeze({width:1800,height:1100,cell:100,sight:190,speed:150,daySeconds:120,fieldCap:EXPEDITION_FIELD_CAP,armyCap:1000,reliefArmy:18,patrolRespawnDays:3,fortLootGold:100,patrolLootGold:50});
export const CAMP=Object.freeze({id:'camp',x:180,y:820,name:'河谷营地',kind:'camp'});
export const TERRAIN=Object.freeze({river:{x:835,width:100},bridges:[{x:810,y:490,width:150,height:130}],rocks:[{x:540,y:390,r:70},{x:1120,y:800,r:80},{x:1480,y:420,r:65}]});
export const FORTS=Object.freeze([{id:'fort1',x:650,y:700,name:'河西哨所',enemyCount:16,difficulty:1},{id:'fort2',x:1100,y:300,name:'石桥营寨',enemyCount:30,difficulty:2},{id:'fort3',x:1580,y:180,name:'山口要塞',enemyCount:52,difficulty:3}]);
const regionRoutes=createRegionRoutes(FORTS.at(-1));
export const EVENTS=Object.freeze([{id:'event1',x:370,y:770,name:'荒野补给'},{id:'event2',x:640,y:220,name:'林间奇遇'},{id:'event3',x:1150,y:560,name:'商旅遗迹'},{id:'event4',x:1500,y:850,name:'远方遗迹'}]);
// Post-valley encounters stay attached to the mountain-pass map landmark.
// This is a repeatable battlefield progression, not additional overworld regions.
export const FRONTIER=Object.freeze([
 {enemyCount:80,difficulty:3,terrain:'forest'}, {enemyCount:140,difficulty:6,terrain:'bridge'},
 {enemyCount:240,difficulty:10,terrain:'plain'}, {enemyCount:400,difficulty:16,terrain:'forest'},
 {enemyCount:600,difficulty:24,terrain:'bridge'}, {enemyCount:800,difficulty:34,terrain:'plain'},
 {enemyCount:1000,difficulty:46,terrain:'forest'}, {enemyCount:1000,difficulty:60,terrain:'bridge'}
]);
const frontierCompanies = new Map([
 [6, {name:'燧火军阵', companies:[[23, 40], [22, 20], [30, 25], [31, 15]]}],
 [7, {name:'金丹符卫', companies:[[26, 33], [32, 20], [33, 20], [28, 15], [29, 12]]}],
 [8, {name:'火药金丹关', companies:[[26, 25], [32, 20], [30, 22], [31, 14], [33, 14], [29, 5]]}],
]);
const FRONTIER_ROSTER_VERSION = 1;
const hasFrontierCompanies = difficulty => frontierCompanies.has(FRONTIER.findIndex(tier=>tier.difficulty===difficulty)+1);
export function frontierStatus(p,{repeat=false,tier:chosenTier}={}){
 const e=p.expedition??defaultExpedition(),wins=e.frontierWins??0;
 const tier=repeat&&Number.isInteger(chosenTier)?chosenTier:Math.max(1,Math.min(FRONTIER.length,wins+(repeat?0:1)));
 const spec=FRONTIER[tier-1],themed=frontierCompanies.get(tier);
 return {
  id:repeat?'frontier-repeat':'frontier',kind:'frontier',x:1580,y:180,name:'山口边境 · '+tier+'阶',
  ...(themed?{companyName:themed.name,frontierRoster:FRONTIER_ROSTER_VERSION}:{}),
  unlocked:e.forts.length===FORTS.length,completed:wins>=FRONTIER.length,wins,tier,...spec,
  levelCap:Math.min(80,10+wins*10),nextLevelCap:Math.min(80,(repeat?10:20)+wins*10),
  loot:{gold:spec.enemyCount*(8+2*tier),food:80+spec.enemyCount*2,xp:80*tier,materials:45*tier,spirit:18*tier},
 };
}
function encounterTarget(e,kind,id){const engine=regionEngine(e);if(engine)return engine.targetFor(regionState(e),kind,id);if(kind==='frontier'){if(e.forts.length!==FORTS.length)return null;if(id==='frontier')return frontierStatus({expedition:e});const tier=id==='frontier-repeat'?Math.min(8,e.frontierWins??0):Number(/^frontier-repeat-([1-8])$/.exec(id)?.[1]);return Number.isInteger(tier)&&tier>=1&&tier<=Math.min(8,e.frontierWins??0)?frontierStatus({expedition:e},{repeat:true,tier}):null;}return kind==='fort'?FORTS.find(x=>x.id===id):kind==='event'?EVENTS.find(x=>x.id===id):(()=>{const patrol=e.patrols.find(x=>x.id===id);return patrol?{...patrol,...origins.find(o=>o.id===id),x:patrol.x,y:patrol.y}:null})()}
// A pending fight is an inventory transaction. Validate it against its saved
// content version, including the flank reduction at the time it was opened.
const FORT_CONTENT_VERSION = 2;

function pendingEnemyCount(encounter, target) {
 if (encounter.region === 'north' && encounter.contentVersion === 1) {
  if (target.id === 'north-pass') return 105;
  if (target.id === 'north-watch') return 175;
  if (target.id === NORTH.boss.id) return 300 - target.flanksCleared * 60;
 }
 return target.enemyCount ?? (encounter.kind === 'patrol' ? 12 : 10);
}
function encounterTerrain(kind,target){if(regionDefinition(target.regionId)?.engine)return target.terrain;return kind==='frontier'?target.terrain:kind==='fort'&&target.id==='fort2'?'bridge':kind==='patrol'?'forest':'plain'}
const origins=[{id:'patrol1',x:600,y:580},{id:'patrol2',x:1230,y:470},{id:'patrol3',x:1470,y:250},
 {id:'scout1',x:420,y:590,scout:true,enemyCount:6,difficulty:1},
 {id:'scout2',x:710,y:850,scout:true,enemyCount:8,difficulty:1},
 {id:'scout3',x:1250,y:670,scout:true,enemyCount:12,difficulty:1}];
const patrolIds=origins.map(p=>p.id),legacyPatrolIds=patrolIds.slice(0,3);
const scoutReady=(e,o)=>!o.scout||o.id!=='scout3'||e.forts.length>=1;
const scoutDelay=(e,id)=>75+(e.seed+e.encounterSerial*31+id.charCodeAt(id.length-1)*17)%46;
const worldSeconds=e=>(e.day-1)*WORLD.daySeconds+e.dayProgress;

const clone=p=>structuredClone(p),int=(x,max=1e9)=>Number.isSafeInteger(x)&&x>=0&&x<=max,finite=(x,max)=>Number.isFinite(x)&&x>=0&&x<=max,dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const validType=t=>Number.isInteger(Number(t))&&Number(t)>=0&&Number(t)<UNITS.length;
const inside=p=>p&&finite(p.x,WORLD.width)&&finite(p.y,WORLD.height);
const uniqueIds=(arr,allowed)=>Array.isArray(arr)&&new Set(arr).size===arr.length&&arr.every(v=>allowed.includes(v));
function reveal(e,sight=WORLD.sight){
 const seen=new Set(e.explored),{x,y}=e.player;
 for(let row=Math.max(0,Math.ceil((y-sight-50)/100));row<=Math.min(10,Math.floor((y+sight-50)/100));row++){
  for(let col=Math.max(0,Math.ceil((x-sight-50)/100));col<=Math.min(17,Math.floor((x+sight-50)/100));col++){
   if((col*100+50-x)**2+(row*100+50-y)**2<=sight**2)seen.add(row*18+col);
  }
 }
 if(seen.size!==e.explored.length)e.explored=[...seen].sort((a,b)=>a-b);
}
export function defaultExpedition(){const e={version:2,currentRegion:'valley',north:defaultNorth(),seed:7319,food:100,army:{0:{trained:12,merc:0,deployed:12,level:1,skill:0},1:{trained:6,merc:0,deployed:6,level:1,skill:0},2:{trained:6,merc:0,deployed:6,level:1,skill:0}},production:{farm:1,shop:0},day:1,dayProgress:0,player:{x:CAMP.x,y:CAMP.y},explored:[],forts:[],events:[],patrols:origins.map(p=>({id:p.id,x:p.x,y:p.y,alive:p.id!=='scout3'})),pendingEncounter:null,lastSettlement:null,encounterSerial:0,supportUsed:0};reveal(e);return e}
export const END_DAY_TRAVEL=300;
export const unitBattleXpRequired=level=>32+4*level;
export function validateExpedition(e){
 if(e===undefined)return true;
 if(e?.version===1&&e.regions!==undefined)return false;
 if(!e||![1,2].includes(e.version)||(e.version===2&&!validateRegions(e))||!int(e.seed)||!int(e.food)||!int(e.day)||e.day<1||(!finite(e.dayProgress,WORLD.daySeconds)||e.dayProgress>=WORLD.daySeconds)||!inside(e.player)||!int(e.encounterSerial)||!int(e.supportUsed)||!e.production||!int(e.production.farm,15)||!int(e.production.shop,10)||!e.army||typeof e.army!=='object'||Array.isArray(e.army))return false;
 let total=0;for(const [t,a]of Object.entries(e.army)){if(!validType(t)||String(Number(t))!==t||!a||!int(a.trained,WORLD.armyCap)||!int(a.merc,WORLD.armyCap)||!int(a.deployed,WORLD.armyCap)||a.deployed>a.trained+a.merc||!int(a.level,80)||a.level<1||!int(a.skill,10)||(a.veteran!==undefined&&!validVeteranRecord(a.veteran))||(a.battleXp!==undefined&&!int(a.battleXp,a.level===80?0:unitBattleXpRequired(a.level))))return false;total+=a.trained+a.merc}if(total>WORLD.armyCap)return false;
 if(e.endDayAnchor!==undefined&&(!inside(e.endDayAnchor)||e.endDayAnchor.region!==(e.currentRegion||'valley')))return false;
 if(e.frontierWins!==undefined&&(!int(e.frontierWins)||e.frontierWins>0&&(!Array.isArray(e.forts)||e.forts.length!==FORTS.length)))return false;
 if(!uniqueIds(e.explored,Array.from({length:198},(_,i)=>i))||!uniqueIds(e.forts,FORTS.map(x=>x.id))||!uniqueIds(e.events,EVENTS.map(x=>x.id)))return false;
 if(!Array.isArray(e.patrols)||![3,origins.length].includes(e.patrols.length)||!uniqueIds(e.patrols.map(x=>x?.id),e.patrols.length===3?legacyPatrolIds:patrolIds)||!e.patrols.every(p=>inside(p)&&typeof p.alive==='boolean'&&(p.respawnDay===undefined||int(p.respawnDay))&&(p.respawnAt===undefined||finite(p.respawnAt,1e12))))return false;
 if(e.formationDraft!==undefined&&!validFormationDraft(e.formationDraft,UNITS.length))return false;
 if(e.lastSettlement!==null&&(!e.lastSettlement||typeof e.lastSettlement.id!=='string'||!['win','loss','retreat'].includes(e.lastSettlement.result)))return false;
 if(e.lastSettlement?.report!==undefined&&(!validateBattleReport(e.lastSettlement.report)||(e.lastSettlement.result!=='win'&&(e.lastSettlement.report.honors!==undefined||e.lastSettlement.report.rows.some(row=>row.veteran!==undefined)||Object.values(e.lastSettlement.report.loot).some(n=>n!==0)))||
  (e.lastSettlement.result==='retreat'&&e.lastSettlement.report.rows.some(row=>row.levelAfter!==undefined))))return false;
 const b=e.pendingEncounter;if(b!==null){if(!b||typeof b.id!=='string'||!['fort','patrol','event','frontier'].includes(b.kind)||!int(b.seed)||!int(b.enemyCount,WORLD.armyCap)||!int(b.difficulty,80)||!Array.isArray(b.army)||!b.army.length)return false;let n=0;const ts=new Set();for(const a of b.army){if(!a||typeof a.type!=='number')return false;const owned=e.army[a.type];if(!validType(a.type)||ts.has(a.type)||!int(a.count,WORLD.armyCap)||a.count<1||!int(a.merc,a.count)||!int(a.level,80)||a.level<1||!int(a.skill,10)||!owned||owned.level!==a.level||owned.skill!==a.skill||owned.deployed!==a.count||a.merc>owned.merc||a.count-a.merc>owned.trained)return false;ts.add(a.type);n+=a.count}if(n>WORLD.armyCap||Object.entries(e.army).some(([t,a])=>a.deployed>0&&!ts.has(Number(t))))return false;const def=regionDefinition(activeRegionId(e));if(def.engine?(b.region!==def.id||!def.encounterVersions.includes(b.contentVersion)):(b.region&&b.region!=='valley')||(b.contentVersion!==undefined&&(b.kind!=='fort'||b.contentVersion!==FORT_CONTENT_VERSION)))return false;if(b.frontierRoster!==undefined&&(b.kind!=='frontier'||b.frontierRoster!==FRONTIER_ROSTER_VERSION||!hasFrontierCompanies(b.difficulty)))return false;const target=encounterTarget(e,b.kind,b.targetId);if(!target||encounterCleared(e,b.kind,b.targetId,target)||b.terrain!==encounterTerrain(b.kind,target)||b.difficulty!==(target.difficulty??1)||b.enemyCount!==pendingEnemyCount(b,target)||b.id!==`exp-${e.seed}-${e.encounterSerial}`||e.lastSettlement?.id===b.id)return false}
 return true;
}
export function normalizeExpeditionProfile(profile){const p=clone(profile);if(p.expedition===undefined)p.expedition=defaultExpedition();else if(!validateExpedition(p.expedition))throw Error('远征存档版本不支持或数据损坏，已保留原件');if(p.expedition.version===1){p.expedition.version=2;p.expedition.currentRegion='valley';p.expedition.north=defaultNorth()}for(const o of origins)if(!p.expedition.patrols.some(p=>p.id===o.id))p.expedition.patrols.push({id:o.id,x:o.x,y:o.y,alive:false,respawnAt:worldSeconds(p.expedition)+15});p.expedition.north=regionDefinition('north').engine.normalizePatrols(p.expedition.north);for(const patrol of p.expedition.patrols)if(!origins.find(o=>o.id===patrol.id).scout&&!patrol.alive&&patrol.respawnDay===undefined)patrol.respawnDay=p.expedition.day+WORLD.patrolRespawnDays;return p}
function transaction(profile,fn,{battle=false}={}){let p;try{p=normalizeExpeditionProfile(profile)}catch(err){return {ok:false,profile,message:err.message}}if(!battle&&p.expedition.pendingEncounter)return {ok:false,profile,message:'请先完成当前战斗'};try{const result=fn(p)||{};if(result.ok===false)return {profile,...result};if(!validateExpedition(p.expedition)||!int(p.gold))throw Error('远征数据校验失败');return {ok:true,profile:p,message:'',...result}}catch(err){return {ok:false,profile,message:err.message}}}
const fail=message=>({ok:false,message});
export function armySummary(p){const e=p.expedition??defaultExpedition(),rows=Object.entries(e.army).map(([type,a])=>({type:Number(type),...a,count:a.trained+a.merc,reserve:a.trained+a.merc-a.deployed}));return {rows,trained:rows.reduce((s,a)=>s+a.trained,0),foodDaily:Math.ceil(rows.reduce((s,a)=>s+a.count,0)/4),wagesDaily:rows.reduce((s,a)=>s+a.merc,0),total:rows.reduce((s,a)=>s+a.count,0),deployed:rows.reduce((s,a)=>s+a.deployed,0),merc:rows.reduce((s,a)=>s+a.merc,0),cap:WORLD.armyCap,fieldCap:WORLD.fieldCap,fieldActive:Math.min(WORLD.fieldCap,rows.reduce((s,a)=>s+a.deployed,0)),fieldReserve:Math.max(0,rows.reduce((s,a)=>s+a.deployed,0)-WORLD.fieldCap)}}
export function resourceSummary(p){const e=p.expedition??defaultExpedition(),a=armySummary(p);return {gold:p.gold,food:e.food,day:e.day,dayProgress:e.dayProgress,foodIncome:e.production.farm*18,goldIncome:e.production.shop*12,foodUpkeep:Math.ceil(a.total/4),goldUpkeep:a.merc,levelCap:Math.max(e.forts.length===FORTS.length?frontierStatus(p).levelCap:Math.min(10,3+e.forts.length*3),regionalLevelCap(e)),...a}}
function row(e,t){return e.army[t]??=( {trained:0,merc:0,deployed:0,level:1,skill:0})}
export function recruitTraining(profile,type,count=1){return transaction(profile,p=>{if(!atSupply(p))return fail('请先带队返回营地或连通驿站');if(!validType(type)||!unitAvailable(p,Number(type))||!int(count,WORLD.armyCap)||count<1)return fail('兵种未解锁或人数无效');const {gold,food}=trainingCost(type,count,p);if(armySummary(p).total+count>WORLD.armyCap)return fail(`首阶段总队伍上限 ${WORLD.armyCap}，含有限后备队；战场同时最多 ${WORLD.fieldCap}`);if(p.gold<gold||p.expedition.food<food)return fail('金币或粮食不足');p.gold-=gold;p.expedition.food-=food;const a=row(p.expedition,type);a.trained+=count;a.deployed+=count;return {message:`训练 ${count} 名士兵`,cost:{gold,food}}})}
export function recruitMerc(profile,count=1){return transaction(profile,p=>{if(!atSupply(p))return fail('请先带队返回营地或连通驿站');if(!int(count,WORLD.armyCap)||count<1||armySummary(p).total+count>WORLD.armyCap)return fail(`人数无效或超过首阶段 ${WORLD.armyCap} 总队伍上限`);if(p.gold<count*8)return fail('金币不足');p.gold-=count*8;const a=row(p.expedition,0);a.merc+=count;a.deployed+=count;return {message:`招募 ${count} 名雇佣兵，每日每人 1 金币`}})}
export function changeFormation(profile,type,delta){return transaction(profile,p=>{const a=p.expedition.army[type];if(!a||!Number.isSafeInteger(delta)||a.deployed+delta<0||a.deployed+delta>a.trained+a.merc)return fail('编队人数无效');a.deployed+=delta;return {message:'编队已调整'}})}
export function upgradeUnit(profile,type){return transaction(profile,p=>{const a=p.expedition.army[type];if(!a)return fail('请先招募该兵种');if(a.level>=80)return fail('已达兵种最高等级80级');if(a.level>=resourceSummary(p).levelCap)return fail('已达当前等级上限，推进据点或边境可提升');const cost=35*a.level;if(p.gold<cost)return fail('金币不足');p.gold-=cost;a.level++;if(a.level===80)delete a.battleXp;return {message:'兵种等级提升'}})}
export function upgradeSkill(profile,type){return transaction(profile,p=>{const a=p.expedition.army[type];if(!a||a.skill>=Math.min(10,a.level))return fail('技能已达当前上限');const cost=45*(a.skill+1);if(p.gold<cost)return fail('金币不足');p.gold-=cost;a.skill++;return {message:'兵种技能提升'}})}
export function buildProduction(profile,kind){return transaction(profile,p=>{if(activeRegion(p)!=='valley')return fail('生产建筑在河谷主营地建设');if(!atSupply(p))return fail('请先带队返回营地或连通驿站');if(!['farm','shop'].includes(kind))return fail('建筑类型无效');const n=p.expedition.production[kind],cost=70+n*50;if(n>=productionLimit(kind))return fail('建筑已达上限');if(p.gold<cost)return fail('金币不足');p.gold-=cost;p.expedition.production[kind]++;return {message:kind==='farm'?'粮田产量提升':'商店收入提升'}})}
// Relief cannot be sold for currency, cannot accumulate an army, and is only available after losses.
export function recoverSquad(profile){return transaction(profile,p=>{const e=p.expedition;if(!atSupply(p))return fail('请返回营地或连通驿站领取援助');if(armySummary(p).total>=WORLD.reliefArmy)return fail('现有兵力充足，请调整编队');const a=row(e,0),n=WORLD.reliefArmy-armySummary(p).total;a.trained+=n;a.deployed+=n;e.food=Math.max(e.food,36);e.supportUsed++;return {message:'营地补足至 18 人，最低36粮；援助不可兑换金币'}})}
function eventType(e,id){return ['supply','merchant','ambush','cache'][(e.seed+EVENTS.findIndex(x=>x.id===id)*7)%4]}
const explorationSight=p=>treeHas(p,'B03')?Math.floor(WORLD.sight*1.15):WORLD.sight;
export function getFog(p){
 const e=p.expedition??defaultExpedition(),map=regionEngine(e)?.config??WORLD,explored=regionState(e).explored;
 const cols=Math.ceil(map.width/map.cell);
 return {cell:map.cell,columns:cols,cols,rows:Math.ceil(map.height/map.cell),cells:[...explored],explored:[...explored],sight:explorationSight(p)};
}
export function getWorldEntities(p){
 const engine=regionEngine(p.expedition);
 if(engine){
  const state=regionState(p.expedition),entities=engine.entities(state);
  for(const route of regionTravelOptions(p)){
   const existing=entities.find(entity=>entity.id===route.exit.id);
   if(existing){
    existing.to=route.to;
    existing.unlocked=route.unlocked;
   }else{
    const {x,y}=route.exit,{width,cell}=engine.config;
    const explored=state.explored.includes(Math.floor(y/cell)*Math.ceil(width/cell)+Math.floor(x/cell));
    entities.push({...route.exit,regionId:engine.config.id,to:route.to,unlocked:route.unlocked,visible:route.unlocked||explored});
   }
  }
  return entities;
 }
 const e=p.expedition??defaultExpedition(),visible=o=>e.explored.includes(Math.min(10,Math.floor(o.y/100))*18+Math.min(17,Math.floor(o.x/100)));return [{...CAMP,visible:true},...FORTS.map(f=>f.id==='fort3'&&e.forts.length===FORTS.length?{...frontierStatus(p),visible:visible(f)}:{...f,kind:'fort',cleared:e.forts.includes(f.id),visible:visible(f)}),...EVENTS.map(v=>({...v,kind:'event',claimed:e.events.includes(v.id),eventType:eventType(e,v.id),visible:visible(v)})),...e.patrols.map(v=>({...v,kind:'patrol',name:v.id.startsWith('scout')?'游荡散兵':'游荡敌军',visible:visible(v)}))]}
function walkable(p){if(p.x<20||p.x>1780||p.y<20||p.y>1080)return false;if(p.x>825&&p.x<945&&!(p.y>=505&&p.y<=605))return false;return !TERRAIN.rocks.some(r=>dist(p,r)<r.r+14)}
// Small static visibility graph routes clicks around rocks without changing manual steering.
function clearSegment(a,b){
 if(!walkable(b))return false;
 const dx=b.x-a.x,dy=b.y-a.y,length2=dx*dx+dy*dy;
 for(const r of TERRAIN.rocks){const t=length2?clamp(((r.x-a.x)*dx+(r.y-a.y)*dy)/length2,0,1):0;if(Math.hypot(a.x+dx*t-r.x,a.y+dy*t-r.y)<r.r+15)return false}
 if(dx){for(const x of [825,945]){const t=(x-a.x)/dx;if(t>=0&&t<=1){const y=a.y+dy*t;if(y<505||y>605)return false}}}
 return true;
}
const navigationPoints=TERRAIN.rocks.flatMap(r=>[-1,1].flatMap(x=>[-1,1].map(y=>({x:r.x+x*(r.r+22),y:r.y+y*(r.r+22)}))));
const navigationEdges=navigationPoints.map(a=>navigationPoints.map(b=>clearSegment(a,b)?dist(a,b):Infinity));
function rockTarget(pos,goal){
 if(clearSegment(pos,goal))return goal;
 const points=[pos,goal,...navigationPoints],cost=points.map(()=>Infinity),previous=[],used=new Set();cost[0]=0;
 for(let k=0;k<points.length;k++){
  let u=-1;for(let i=0;i<points.length;i++)if(!used.has(i)&&(u<0||cost[i]<cost[u]))u=i;
  if(u<0||!Number.isFinite(cost[u]))break;if(u===1){let v=1;while(previous[v]!==0)v=previous[v];return points[v]}used.add(u);
  for(let v=1;v<points.length;v++){if(used.has(v)||v===u)continue;const edge=u>=2&&v>=2?navigationEdges[u-2][v-2]:clearSegment(points[u],points[v])?dist(points[u],points[v]):Infinity;if(cost[u]+edge<cost[v]){cost[v]=cost[u]+edge;previous[v]=u}}
 }
 return goal;
}
// Click-to-move routes river crossings through the visible bridge corridor.
// Rock obstacles use visibility waypoints; the joystick always remains manual.
function travelTarget(pos,target){
 const west=pos.x<825,east=pos.x>945;
 if(west&&target.x>945){if(Math.abs(pos.y-555)>35||pos.x<775)return {x:790,y:555};return {x:980,y:555}}
 if(east&&target.x<825){if(Math.abs(pos.y-555)>35||pos.x>995)return {x:980,y:555};return {x:790,y:555}}
 if(!west&&!east)return {x:target.x>pos.x?980:790,y:555};
 return target;
}
function move(pos,dx,dy){const next={x:clamp(pos.x+dx,20,1780),y:clamp(pos.y+dy,20,1080)};if(walkable(next))Object.assign(pos,next);else{if(walkable({x:next.x,y:pos.y}))pos.x=next.x;if(walkable({x:pos.x,y:next.y}))pos.y=next.y}}
function daily(p){const e=p.expedition,s=resourceSummary(p);e.day++;e.food=Math.max(0,Math.min(1e9,e.food+s.foodIncome-s.foodUpkeep));const funds=p.gold+s.goldIncome;p.gold=Math.max(0,Math.min(1e9,funds-s.goldUpkeep));return {day:e.day,foodDelta:e.food-s.food,goldDelta:p.gold-s.gold,foodIncome:s.foodIncome,goldIncome:s.goldIncome,foodUpkeep:s.foodUpkeep,goldUpkeep:s.goldUpkeep,message:funds<s.goldUpkeep?'军饷不足：首阶段仅预警，金币归零，士兵保留（经济数值暂定）':e.food===0?'粮食耗尽，行军减速；营地可提供救济':'每日生产与消耗已结算'}}
function encounterCleared(e,kind,id,target){
 const map=regionState(e);
 if(kind==='fort')return map.forts.includes(id)||!!map.outposts?.includes(id);
 if(kind==='event')return map.events.includes(id)||(regionEngine(e)?target.eventType:eventType(e,id))!=='ambush';
 return kind==='patrol'&&!target.alive;
}
function start(p,kind,id){const e=p.expedition;if(!['fort','patrol','event','frontier'].includes(kind))return fail('遭遇类型无效');const target=encounterTarget(e,kind,id);if(!target||dist(activePosition(p),target)>105)return fail('请靠近目标');const engine=regionEngine(e);if(target.convoy&&!engine.lineOfSight(activePosition(p),target))return fail('请沿驿道靠近辎重队');if(kind==='event'&&(engine?target.eventType:eventType(e,id))!=='ambush')return fail('此奇遇不是战斗遭遇');if(encounterCleared(e,kind,id,target))return fail('此目标已完成');const army=armySummary(p).rows.filter(a=>a.deployed>0).map(a=>({type:a.type,count:a.deployed,merc:Math.max(0,a.deployed-a.trained),level:a.level,skill:a.skill}));if(!army.length)return fail('请先编入士兵，或返回营地领取援助');e.encounterSerial++;e.pendingEncounter={...(engine?{region:engine.config.id,contentVersion:engine.config.configVersion,name:target.name}:kind==='fort'?{contentVersion:FORT_CONTENT_VERSION}:{}),...(target.frontierRoster?{frontierRoster:target.frontierRoster}:{}),id:`exp-${e.seed}-${e.encounterSerial}`,kind,targetId:id,terrain:encounterTerrain(kind,target),seed:(e.seed+e.encounterSerial*7919)%1e9,army,enemyCount:target.enemyCount??(kind==='patrol'?12:10),difficulty:target.difficulty??1};return {encounter:clone(e.pendingEncounter),message:'遭遇敌军'}}
export function beginEncounter(profile,kind,targetId){if(profile.expedition?.pendingEncounter){if(!validateExpedition(profile.expedition))return {ok:false,profile,message:'远征存档版本不支持或数据损坏，已保留原件'};return {ok:true,profile:clone(profile),encounter:clone(profile.expedition.pendingEncounter),message:'继续未完成的战斗'}};return transaction(profile,p=>start(p,kind,targetId))}
function advanceValleyPatrols(e,delta,deployed){
 for(let i=0;i<e.patrols.length;i++){
  const patrol=e.patrols[i],origin=origins.find(o=>o.id===patrol.id);
  if(!patrol.alive){
   const due=origin.scout?worldSeconds(e)>=(patrol.respawnAt??0)&&scoutReady(e,origin):e.day>=(patrol.respawnDay??e.day+1);
   if(!due||dist(origin,e.player)<=280)continue;
   const angle=(e.seed+e.day*97+i*37)*.73,spawn={x:origin.x+Math.cos(angle)*35,y:origin.y+Math.sin(angle)*35};
   Object.assign(patrol,{x:origin.x,y:origin.y,alive:true});
   if(origin.scout&&dist(spawn,e.player)>280)move(patrol,spawn.x-origin.x,spawn.y-origin.y);
   delete patrol.respawnDay;
   delete patrol.respawnAt;
  }
  const outsideCamp=dist(e.player,CAMP)>150;
  const chase=outsideCamp&&dist(patrol,origin)<360&&dist(patrol,e.player)<(origin.scout?190:245)&&
   (!origin.scout||!e.patrols.some(other=>other!==patrol&&other.alive&&dist(other,e.player)<150));
  const angle=(e.day*120+e.dayProgress)*.035+i+e.seed*.01;
  const target=chase?e.player:{x:origin.x+Math.cos(angle)*65,y:origin.y+Math.sin(angle)*65};
  const d=dist(target,patrol);
  if(d>1)move(patrol,(target.x-patrol.x)/d*delta*(chase?80:28),(target.y-patrol.y)/d*delta*(chase?80:28));
  if(outsideCamp&&deployed&&dist(patrol,e.player)<38)return {kind:'patrol',id:patrol.id};
 }
 return null;
}
function advanceWorldState(p,dt,input){
 const e=p.expedition;
 if(e.pendingEncounter||!input.active||!Number.isFinite(dt)||dt<=0)return {};
 const delta=Math.min(.25,dt),speed=WORLD.speed*(e.food?1:.65),sight=explorationSight(p);
 const deployed=Object.values(e.army).some(row=>row.deployed>0),position=activePosition(p);
 const engine=regionEngine(e);
 let encounter,nearby;
 if(engine){
  ({encounter,nearby}=engine.advance(regionState(e),delta,{...input,speed,sight,deployed,seed:e.seed}));
 }else{
  let vx=0,vy=0;
  if(input.vector){vx=Number(input.vector.x)||0;vy=Number(input.vector.y)||0}
  else if(input.target&&inside(input.target)){
   const goal=rockTarget(e.player,travelTarget(e.player,input.target));
   vx=goal.x-e.player.x;vy=goal.y-e.player.y;
  }
  const length=Math.hypot(vx,vy);
  if(Number.isFinite(length)&&length>.5){
   const step=input.vector?speed*delta:Math.min(length,speed*delta);
   move(e.player,vx/length*step,vy/length*step);
  }
  reveal(e,sight);
 }
 if(e.endDayAnchor&&dist(position,e.endDayAnchor)>=END_DAY_TRAVEL)delete e.endDayAnchor;
 e.dayProgress+=delta;
 let daySettlement;
 if(e.dayProgress+1e-9>=WORLD.daySeconds){
  e.dayProgress=Math.max(0,e.dayProgress-WORLD.daySeconds);
  if(input.endToday)anchorEndDay(p);
  daySettlement=daily(p);
 }
 if(!engine){
  encounter=advanceValleyPatrols(e,delta,deployed);
  if(!encounter&&input.includeNearby!==false)nearby=getWorldEntities(p).find(x=>x.kind!=='patrol'&&dist(x,e.player)<80&&!x.cleared&&!x.claimed);
 }
 return encounter?{...start(p,encounter.kind,encounter.id),daySettlement}:{daySettlement,nearby};
}

export function advanceWorld(profile,dt,input={}){
 return transaction(profile,p=>advanceWorldState(p,dt,input),{battle:true});
}

// The active map owns this transient copy. Only detached, checked checkpoints reach storage.
export function createWorldStepper(){
 let working;
 return (profile,dt,input={})=>{
  try{
   if(profile!==working)working=normalizeExpeditionProfile(profile);
   return {ok:true,profile:working,...advanceWorldState(working,dt,input)};
  }catch(error){
   working=undefined;
   return {ok:false,profile,message:error.message};
  }
 };
}
export const expeditionCheckpoint=profile=>transaction(profile,()=>({}),{battle:true});

export function interact(profile,kind,id,choice='inspect'){return transaction(profile,p=>{const e=p.expedition;const engine=regionEngine(e);if(engine)return regionInteract(p,engine,kind,id,choice);if(kind==='camp'){if(dist(e.player,CAMP)>100)return fail('请返回营地');e.food=Math.max(e.food,12);return {message:'营地休整，最低口粮已补足'}}if(kind==='fort')return start(p,kind,id);if(kind==='frontier'){const f=frontierStatus(p);if(!f.unlocked||id!=='frontier'||dist(e.player,f)>100)return fail('先占领河谷三据点，再前往山口');if(choice==='fight')return start(p,kind,id);if(choice==='repeat'&&f.wins>0)return start(p,kind,'frontier-repeat');if(/^repeat-[1-8]$/.test(choice)&&f.wins>0)return start(p,kind,'frontier-'+choice);if(choice==='leave')return {message:'暂缓边境远征，可先回营补充兵力'};if(choice!=='inspect')return fail('无效选择');return {event:{...f,eventType:'frontier',choices:f.completed?['repeat','leave']:f.wins>0?['fight','repeat','leave']:['fight','leave']},message:'边境远征有真实战损，请确认兵力'}}if(kind!=='event')return fail('无效互动');const v=EVENTS.find(x=>x.id===id);if(!v||dist(e.player,v)>100)return fail('请靠近奇遇');if(e.events.includes(id))return fail('该奇遇已经处理');const type=eventType(e,id);if(choice==='inspect')return {event:{...v,eventType:type,choices:type==='merchant'?['trade','leave']:type==='ambush'?['fight','leave']:['claim','leave']},message:type==='merchant'?'商旅：20 金币换 40 粮食':type==='ambush'?'遗迹附近有敌人，是否迎战？':'发现物资，是否收取？'};if(choice==='leave')return {message:'暂时绕行，可随时回来处理'};if(type==='ambush'&&choice==='fight')return start(p,'event',id);const before={gold:p.gold,food:e.food};if(type==='merchant'&&choice==='trade'){if(p.gold<20)return fail('需要 20 金币');p.gold-=20;e.food=Math.min(1e9,e.food+40)}else if(['supply','cache'].includes(type)&&choice==='claim'){e.food=Math.min(1e9,e.food+30);p.gold=Math.min(1e9,p.gold+15)}else return fail('无效选择');e.events.push(id);const loot={food:e.food-before.food,gold:p.gold-before.gold};const gained=Object.entries(loot).filter(([,n])=>n>0).map(([k,n])=>(k==='food'?'粮食':'金币')+' +'+n);return {loot,receipt:{id,name:v.name,kind:type,loot,totals:{food:e.food,gold:p.gold}},message:gained.length?'已入库：'+gained.join(' · '):'背包已达上限，本次未增加物资'}})}
// Award once inside the same transaction as casualties, loot and the saved receipt.
function applyBattleExperience(p,encounter,result,types,honors){
 const growth=new Map();
 if(result==='retreat'||!types.length)return growth;
 const cap=Math.min(80,resourceSummary(p).levelCap);
 const victoryXp=12+2*encounter.difficulty;
 const award=result==='win'?Math.round(victoryXp*(100+battleHonorXp(honors))/100):Math.floor(victoryXp/3);
 for(const type of types){
  const row=p.expedition.army[type],initialLevel=row.level;
  if(initialLevel>=80)continue;
  const previousXp=row.battleXp??0;
  const bonus=result==='win'?veteranExperienceBonus(row.veteran,award):0;
  let xp=previousXp+award+bonus,spent=0;
  while(row.level<cap&&xp>=unitBattleXpRequired(row.level)){
   const cost=unitBattleXpRequired(row.level);
   xp-=cost;spent+=cost;row.level++;
  }
  row.battleXp=row.level===80?0:Math.min(xp,unitBattleXpRequired(row.level));
  const battleXpGained=spent+row.battleXp-previousXp;
  const veteranXp=Math.max(0,battleXpGained-award);
  if(battleXpGained>0||row.level>initialLevel)growth.set(type,{
   battleXpGained,levelAfter:row.level,...(veteranXp?{veteranXp}:{})
  });
 }
 return growth;
}
export function settleEncounter(profile,outcome){return transaction(profile,p=>{const e=p.expedition,b=e.pendingEncounter;if(!outcome||!b||outcome.id!==b.id)return fail(e.lastSettlement?.id===outcome?.id?'该战斗已结算':'战斗记录不匹配');if(!['win','loss','retreat'].includes(outcome.result)||!Array.isArray(outcome.survivors))return fail('战斗结果无效');
const participatingTypes=outcome.participatingTypes===undefined?[]:outcome.participatingTypes;
if(!uniqueIds(participatingTypes,b.army.map(row=>row.type)))return fail('登场兵种数据无效');
const survivors=new Map();for(const s of outcome.survivors){const original=b.army.find(a=>a.type===s.type);if(!original||survivors.has(s.type)||!int(s.count,original.count)||(s.merc!==undefined&&(!int(s.merc,original.merc)||s.merc>s.count)))return fail('幸存士兵数据无效');survivors.set(s.type,s)}for(const snap of b.army){const a=e.army[snap.type],s=survivors.get(snap.type)??{count:0};let remainingMerc=s.merc??Math.min(snap.merc,s.count),remainingTrained=s.count-remainingMerc;if(remainingTrained>snap.count-snap.merc)return fail('幸存士兵数据无效');a.trained-=snap.count-snap.merc-remainingTrained;a.merc-=snap.merc-remainingMerc;a.deployed=s.count}if(outcome.tactics!==undefined&&(!validBattleTactics(outcome.tactics)||outcome.tactics.zeroLossSquads.length>outcome.survivors.reduce((sum,row)=>sum+row.count,0)))return fail('战术战果数据无效');
const honors=battleHonors(b,outcome),engine=regionEngine(e);
const convoy=engine?.targetFor(regionState(e),b.kind,b.targetId)?.convoy;
let loot={gold:0,food:0,xp:0,materials:0,spirit:0};if(outcome.result==='win'){const before={gold:p.gold,food:e.food,xp:p.xp??0,materials:p.materials??0,spirit:p.spirit??0};loot={gold:b.kind==='fort'?WORLD.fortLootGold*b.difficulty:WORLD.patrolLootGold,food:b.kind==='fort'?40:18,xp:b.kind==='fort'?45*b.difficulty:20,materials:b.kind==='fort'?30*b.difficulty:12,spirit:b.kind==='fort'?12*b.difficulty:4};if(b.kind==='patrol'&&b.targetId.startsWith('scout'))loot={gold:20,food:8,xp:8,materials:4,spirit:1};if(engine)loot={...encounterTarget(e,b.kind,b.targetId).loot};if(b.kind==='frontier')loot={...encounterTarget(e,b.kind,b.targetId).loot};loot.materials+=(treeHas(p,'T01')?1:0)+(treeHas(p,'T13')?2:0)+(treeHas(p,'T19')?2:0);loot.spirit+=(treeHas(p,'X02')?1:0)+(treeHas(p,'X13')?2:0);addHonorLoot(honors,loot,before);for(const key of ['xp','materials','spirit']){if(!int(p[key]??0))return fail('成长资源数据无效');p[key]=Math.min(1e9,(p[key]??0)+loot[key])}p.gold=Math.min(1e9,p.gold+loot.gold);e.food=Math.min(1e9,e.food+loot.food);for(const key of Object.keys(loot))loot[key]=(key==='food'?e.food:p[key])-before[key];if(b.kind==='frontier'&&b.targetId==='frontier')e.frontierWins=Math.max(e.frontierWins??0,Math.min(FRONTIER.length,(e.frontierWins??0)+1));if(engine)setRegionState(e,engine.complete(regionState(e),b.kind,b.targetId));if(!engine&&b.kind==='fort')e.forts.push(b.targetId);if(!engine&&b.kind==='event')e.events.push(b.targetId);if(!engine&&b.kind==='patrol'){const patrol=e.patrols.find(x=>x.id===b.targetId);patrol.alive=false;if(origins.find(o=>o.id===patrol.id).scout)patrol.respawnAt=worldSeconds(e)+scoutDelay(e,patrol.id);else patrol.respawnDay=e.day+WORLD.patrolRespawnDays}}else{const home=engine?engine.retreatPoint(regionState(e)):CAMP;regionState(e).player={x:home.x,y:home.y};e.food=Math.max(e.food,8)}if(outcome.result!=='retreat'&&participatingTypes.length)delete e.endDayAnchor;
else if(outcome.result!=='win'&&e.endDayAnchor)anchorEndDay(p);
const draft=recordFormationDraft(b,outcome.formation);
if(outcome.result==='win'){
 if(e.formationDraft?.key===formationEncounterKey(b))delete e.formationDraft;
}else if(validFormationDraft(draft,UNITS.length)){
 e.formationDraft=draft;
}
const growth=applyBattleExperience(p,b,outcome.result,participatingTypes,honors);
const veterans=new Map();
if(outcome.result==='win')for(const type of participatingTypes){
 const original=b.army.find(row=>row.type===type);
 const row=e.army[type],previous=row.veteran;
 row.veteran=recordVeteranVictory(previous,survivors.get(type)?.count===original.count);
 veterans.set(type,row.veteran);
}
e.lastSettlement={id:b.id,result:outcome.result,report:makeBattleReport(b,outcome,loot,e.day,growth,honors,veterans)};e.pendingEncounter=null;const message=outcome.result==='win'
 ?convoy?`已截获辎重，终点守军减少 ${convoy.reduction} 人`:'战利品已入库，阵亡士兵不会自动补充'
 :'已撤回营地；仅保留幸存者，可领取基础救济';
return {loot,message}} ,{battle:true})}

export const getArmyRows=p=>armySummary(p).rows;
export const levelCap=p=>resourceSummary(p).levelCap;
export const trainingCost=(type,count=1,p={})=>({gold:Math.ceil(Math.ceil((UNITS[type]?.cost??0)*.45)*(treeHas(p,'T24')?.9:1)*([30,31].includes(Number(type))&&treeHas(p,'T30')?.95:1))*count,food:count*2});
export const mercCost=(count=1)=>({gold:count*8,food:0,wagesDaily:count});
export const unitUpgradeCost=(p,type)=>35*(p.expedition?.army[type]?.level??1);
export const skillUpgradeCost=(p,type)=>45*((p.expedition?.army[type]?.skill??0)+1);
export const productionCost=(p,kind)=>70+(p.expedition?.production[kind]??0)*50;

// Valley and North use their historical fort templates. Later regional
// companies can come directly from the region's target configuration.
const fortCompanies = new Map([
 ['fort1', [[0, 75], [1, 25]]],
 ['fort2', [[2, 40], [18, 35], [1, 25]]],
 ['fort3', [[14, 55], [20, 35], [23, 10]]],
 ['north-pass', [[23, 45], [26, 35], [24, 20]]],
 ['north-watch', [[14, 40], [5, 30], [20, 25], [17, 5]]],
]);

function companyRows(companies, total, level) {
 let assigned = 0, cumulativeShare = 0;
 return companies.map(([type, share]) => {
  cumulativeShare += share;
  const cumulative = Math.round(total * cumulativeShare / 100);
  const count = cumulative - assigned;
  assigned = cumulative;
  return {type, count, level};
 }).filter(row => row.count > 0);
}

function citadelArmy(count, level) {
 // The central line holds its position. Each cleared flank cuts the mounted
 // and flying-sword detachments before it affects any other defenders.
 const core = NORTH.boss.enemyCount - NORTH.forts.length * NORTH.boss.flankReduction;
 const main = companyRows([[26, 65], [23, 25], [29, 10]], Math.min(core, count), level);
 const flank = companyRows([[27, 50], [28, 50]], Math.max(0, count - core), level);
 return [...main, ...flank];
}

export function encounterArmy(b) {
 const garrison=regionDefinition(b.region??b.regionId)?.engine?.garrisonCompanies(b.targetId??b.id);
 if(garrison){
  const id=b.targetId??b.id;
  const desertFlank=(b.region??b.regionId)==='desert'&&b.contentVersion!==1&&
   (id==='desert-convoy'||id!=='desert-citadel'&&(b.kind==='fort'||b.kind==='outpost'));
  // Keep the original garrison for battles already pending in WP-4 saves.
  const companies=desertFlank?[[garrison[0][0],garrison[0][1]-10],...garrison.slice(1),[27,10]]:garrison;
  return companyRows(companies,b.enemyCount,b.difficulty);
 }
 const legacyFort = b.region === 'north' ? b.contentVersion === 1 : b.id && b.contentVersion === undefined;
 if (b.kind === 'fort' && !legacyFort) {
  if (b.targetId === NORTH.boss.id) return citadelArmy(b.enemyCount, b.difficulty);
  const companies = fortCompanies.get(b.targetId);
  if (companies) return companyRows(companies, b.enemyCount, b.difficulty);
 }
 const tier = b.kind === 'frontier' ? FRONTIER.findIndex(f => f.difficulty === b.difficulty) + 1 : 0;
 const themed = frontierCompanies.get(tier);
 // Pending battles from older saves keep the rosters shown before the update.
 if (themed && (!b.id || b.frontierRoster === FRONTIER_ROSTER_VERSION)) {
  return companyRows(themed.companies, b.enemyCount, b.difficulty);
 }
 if (tier === 6) return companyRows([[23, 40], [22, 20], [24, 15], [28, 15], [29, 10]], b.enemyCount, b.difficulty);
 const types = tier >= 7 ? [26,28,29] : tier >= 4 ? [22,24,23] : tier >= 2 ? [18,20,2] : [0,1,2];
 const main = Math.ceil(b.enemyCount * .55), ranged = Math.floor(b.enemyCount * .25);
 return types.map((type, i) => ({type, count: [main, ranged, b.enemyCount - main - ranged][i], level: b.difficulty}));
}

export function dismissReserve(profile,type,count){return transaction(profile,p=>{const e=p.expedition,a=e.army[type];if(!atSupply(p))return fail('请先返回营地或连通驿站');if(!a||!int(count,WORLD.armyCap)||count<1||count>a.trained+a.merc-a.deployed)return fail('只能遣散实际留营士兵');const trainedReserve=Math.max(0,a.trained-a.deployed),mercReserve=a.trained+a.merc-a.deployed-trainedReserve,merc=Math.min(count,mercReserve);a.merc-=merc;a.trained-=count-merc;return {message:'已遣散 '+count+' 名留营士兵，不返还训练资源',dismissed:count}})}

export const productionLimit=kind=>kind==='farm'?15:10;

export const activeRegion=p=>activeRegionId(p.expedition);
export const activePosition=p=>regionState(p.expedition).player;
function anchorEndDay(p){
 p.expedition.endDayAnchor={...activePosition(p),region:activeRegion(p)};
}
export const activeCamp=p=>regionEngine(p.expedition)?.nearestCamp(regionState(p.expedition))??CAMP;
export const atSupply=p=>regionEngine(p.expedition)?.atSupply(regionState(p.expedition))??(dist(p.expedition.player,CAMP)<=100);
export function northRetreatHome(p){return regionDefinition('north').engine.retreatPoint(p.expedition.north)}
export function regionTravelOptions(p){
 const e=p.expedition??defaultExpedition(),from=activeRegionId(e),position=regionState(e)?.player??CAMP;
 return regionRoutes.filter(route=>route.from===from).map(route=>({
  ...route,exit:{...route.exit},entry:{...route.entry},
  unlocked:regionDefinition(route.to).canEnter?.(e)??true,
  nearby:dist(position,route.exit)<=105,
 }));
}
export function travelRegion(profile,to){
 return transaction(profile,p=>{
  const e=p.expedition,from=activeRegion(p),route=regionRoutes.find(edge=>edge.from===from&&edge.to===to);
  if(!route)return fail('地区无效');
  const destination=regionDefinition(to);
  if(destination.canEnter&&!destination.canEnter(e))return fail(route.locked);
  if(dist(activePosition(p),route.exit)>105)return fail(route.distant);
  e.currentRegion=to;
  if(!regionState(e))setRegionState(e,destination.engine.createState());
  regionState(e).player={...route.entry};
  if(e.endDayAnchor)anchorEndDay(p);
  return {message:route.message};
 });
}
function regionInteract(p,engine,kind,id,choice){const e=p.expedition,n=regionState(e);
 if(kind==='exit')return fail(engine.config.id==='north'?'请使用地区入口返回河谷':'请使用地区入口切换地图');
 if(kind==='camp'){if(!atSupply(p))return fail('请靠近营地或连通驿站');const gained=Math.max(0,12-e.food);e.food+=gained;return {message:gained?`前线休整，补足 ${gained} 粮`:'已在前线补给点，可付费训练或雇佣'}}
 const target=engine.targetFor(n,kind,id)||engine.entities(n).find(x=>x.id===id);if(!target||dist(n.player,target)>105)return fail('请靠近目标');
 if(choice==='leave')return {message:'暂缓行动，地图进度保留'};
 if(kind==='patrol'||kind==='fort')return start(p,kind,id);
 if(kind==='outpost'){
  if(choice==='repair'){
   const r=engine.repairOutpost(n,id);
   if(!r.ok)return fail(r.message);
   for(const [k,v]of Object.entries(r.cost||{}))if((k==='food'?e.food:p[k]??0)<v)return fail('修复资源不足，可改为迎战守军或返回已有营地');
   for(const [k,v]of Object.entries(r.cost||{})){if(k==='food')e.food-=v;else p[k]-=v}
   setRegionState(e,r.state);
   const repaired=target.beaconRadius?'烽火台已点亮 · 周边迷雾已揭开':'驿站已修复';
   return {message:`${repaired} · 消耗 ${r.cost.gold||0} 金币、${r.cost.materials||0} 营材；未增加士兵`};
  }
  if(choice==='fight')return start(p,'fort',id);
  if(choice==='retreat'){const r=engine.setRetreat(n,id);if(!r.ok)return fail(r.message);setRegionState(e,r.state);return {message:r.message||'回撤点已设置'}}
  return {event:{...target,kind:'outpost',eventType:engine.config.id+'-outpost',choices:n.outposts.includes(id)?['retreat','leave']:['repair','fight','leave']},message:target.beaconRadius?'点亮烽火台后永久揭开周边迷雾；连通后可使用现有金币和粮食训练':'驿站不免费发兵；连通后使用现有金币与粮食训练'};
 }
 if(kind==='event'){
  if(n.events.includes(id))return fail('该奇遇已处理');
  if(choice==='inspect')return {event:{...target,eventType:engine.config.id+'-event',choices:target.eventType==='ambush'?['fight','leave']:['claim','leave']},message:target.name};
  if(choice==='fight'&&target.eventType==='ambush')return start(p,'event',id);
  if(choice!=='claim'||target.eventType==='ambush')return fail('无效选择');
  const before={gold:p.gold,food:e.food,materials:p.materials??0,spirit:p.spirit??0,xp:p.xp??0};for(const [k,v]of Object.entries(target.cost||{})){if(!(k in before)||!int(v)||before[k]<v)return fail('交易资源不足')};for(const [k,v]of Object.entries(target.cost||{})){if(k==='food')e.food-=v;else p[k]-=v}const loot={};for(const [k,v]of Object.entries(target.loot||{})){if(!(k in before)||!int(v))return fail('奖励配置无效');if(k==='food')e.food=Math.min(1e9,e.food+v);else p[k]=Math.min(1e9,(p[k]??0)+v);loot[k]=(k==='food'?e.food:p[k])-before[k]};for(const k of Object.keys(target.cost||{}))loot[k]=(k==='food'?e.food:p[k])-before[k];setRegionState(e,engine.complete(n,'event',id));return {loot,receipt:{id,name:target.name,kind:'supply',loot,totals:{gold:p.gold,food:e.food,materials:p.materials,spirit:p.spirit,xp:p.xp}},message:'探索所得已按实际数量入库'};
 }
 return fail('无效互动');
}
