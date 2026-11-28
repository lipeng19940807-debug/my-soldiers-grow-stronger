import {encounterSite} from '../../src/field-siege.js';
// Replay the supply-and-upgrade route with the same default formation and map as expedition-ui.
import {fresh} from '../../src/game.js';
import {normalizeProfile} from '../../src/profile.js';
import * as E from '../../src/expedition.js';
import {FieldBattle} from '../../src/field-battle.js';
import {WIDE_FIELD} from '../../src/field-geometry.js';
import {transactTree,treeHas,CAMP_SLOTS} from '../../src/tree-progression.js';
import {TREE_BY_ID} from '../../src/tree-data.js';
import {autoFormation} from '../../src/expedition-formation-ui.js';

let profile = normalizeProfile(fresh());
const battles = [], research=[], campSnapshots=[];
const ledger = {trainingGold:0,trainingFood:0,mercenaryGold:0,upgradeGold:0,treeGold:0,treeMaterials:0,treeSpirit:0};
function apply(result) {
 if (!result.ok) throw Error(result.message);
 profile = result.profile;
 return result;
}
function fight() {
 const enc = profile.expedition.pendingEncounter;
 const b = new FieldBattle({...WIDE_FIELD, scenicField:true, profile, player:enc.army,
  site:encounterSite(enc), terrain:enc.terrain, seed:enc.seed,
  enemy:E.encounterArmy(enc), playerCap:E.WORLD.fieldCap, enemyCap:E.WORLD.fieldCap});
 b.arrangeEnemySquads();
 if (!b.deployFormation(autoFormation(b)) || !b.start()) throw Error('Invalid deployment');
 let protectedFirearmTicks=0;
 for (let frame=0; !b.result; frame++) {
  if(frame===12000)throw Error('Battle time limit: '+enc.targetId);
  const firearm=b.units.find(unit=>unit.side===0&&unit.hp>0&&(unit.type===30||unit.type===31)&&
   (unit.qiUntil>b.time||(unit.chapter5GuardUntil>b.time&&!unit.chapter5GuardSpent)));
  if(firearm&&b.fieldGrowth.synergies.has('firearm'))protectedFirearmTicks++;
  if (frame % 30 === 0) {
   const injured = b.units.some(u => !u.side && u.hp < u.maxHp * .9);
   if (injured) b.useSkill('rally');
   if (b.units.some(u => !u.side && u.hp < u.maxHp * .7)) b.useSkill('heal');
  }
  b.advance(1/60);
 }
 const s = b.summary({tactics:true});
 apply(E.settleEncounter(profile,{id:enc.id,result:s.result === 'lose' ? 'loss' : s.result,
  survivors:s.survivors,participatingTypes:[...b.participatingTypes],
  tactics:{controlledObjectives:s.controlledObjectives,zeroLossSquads:s.zeroLossSquads}}));
 battles.push({id:enc.targetId,tier:enc.kind==='frontier'?E.FRONTIER.findIndex(t=>t.difficulty===enc.difficulty)+1:null,enemy:E.encounterArmy(enc),participated:[...b.participatingTypes],protectedFirearmTicks,initial:s.initial,dead:s.dead,seconds:Math.round(s.time),result:s.result,honors:profile.expedition.lastSettlement.report.honors?.awards??[]});
 console.error(JSON.stringify(battles.at(-1)));
 if (s.result !== 'win') throw Error('Lost '+enc.targetId);
}
const find = id => E.getWorldEntities(profile).find(t => t.id === id);
function walk(target,radius=65) {
 for (let i=0; i<4000; i++) {
  if (target.kind === 'patrol') { target=find(target.id); if (!target.alive) return; }
  const p = E.activePosition(profile);
  if (Math.hypot(p.x-target.x,p.y-target.y)<=radius) return;
  apply(E.advanceWorld(profile,.25,{active:true,target}));
  if (profile.expedition.pendingEncounter) fight();
 }
 throw Error('Unreachable '+target.id);
}
function invest(level=1) {
 if (!E.atSupply(profile)) walk(E.activeCamp(profile));
 apply(E.interact(profile,'camp','camp'));
 while (profile.expedition.army[0].level < level) {
  const next = E.upgradeUnit(profile,0);
  if (!next.ok) break;
  ledger.upgradeGold += profile.gold - next.profile.gold;
  apply(next);
 }
 while (profile.gold>=8) {
  const army=E.armySummary(profile);
  const hire = army.merc < army.total*.25;
  const r=hire ? E.recruitMerc(profile) : E.recruitTraining(profile,0);
  if (!r.ok) break;
  ledger[hire ? 'mercenaryGold' : 'trainingGold'] += profile.gold - r.profile.gold;
  ledger.trainingFood += profile.expedition.food - r.profile.expedition.food;
  apply(r);
 }
}
function visit(id) {
 const t = find(id);
 if (t.cleared || t.claimed || t.alive === false) return;
 walk(t,t.kind === 'patrol' ? 0 : 65);
 if (t.kind === 'patrol') return;
 if (t.kind === 'event') {
  const {event}=apply(E.interact(profile,t.kind,id,'inspect'));
  const action = event.choices.includes('claim') ? 'claim' : event.choices.includes('fight') ? 'fight' : profile.gold>=20?'trade':'leave';
  apply(E.interact(profile,t.kind,id,action));
 } else apply(E.beginEncounter(profile,t.kind === 'outpost' ? 'fort' : t.kind,id));
 if (profile.expedition.pendingEncounter) fight();
}
function camp() {
 walk(E.CAMP);
 apply(E.interact(profile,'camp','camp'));
}
function pursue(id) {
 if(treeHas(profile,id))return true;
 const node=TREE_BY_ID.get(id);
 if(![...node.requires,...node.built].every(pursue))return false;
 const kind={X:'research',T:'research',B:'build',U:'recruit'}[node.lane];
 const slot=Array.from({length:CAMP_SLOTS},(_,i)=>i).find(i=>!Object.values(profile.tree.buildings).includes(i));
 const result=transactTree(profile,{kind,id,slot});
 if(!result.ok)return false;
 ledger.treeGold+=profile.gold-result.profile.gold;
 ledger.treeMaterials+=profile.materials-result.profile.materials;
 ledger.treeSpirit+=profile.spirit-result.profile.spirit;
 apply(result);
 research.push(id);
 return true;
}
function goFrontier(repeat=null) {
 walk(find('frontier'));
 const before=profile.expedition.frontierWins??0;
 apply(E.interact(profile,'frontier','frontier',repeat?'repeat-'+repeat:'fight'));
 fight();
 if(profile.expedition.frontierWins!==(repeat?before:before+1))throw Error('Invalid frontier advancement');
}
function grow(type,goalLevel,goalSkill,maxSpend=Infinity) {
 const start=profile.gold;
 for(const [field,goal,fn] of [['level',goalLevel,E.upgradeUnit],['skill',goalSkill,E.upgradeSkill]]) {
  while((profile.expedition.army[type]?.[field]??goal)<goal){
   const next=fn(profile,type);
   if(!next.ok||start-next.profile.gold>maxSpend)break;
   ledger.upgradeGold+=profile.gold-next.profile.gold;
   apply(next);
  }
 }
}
function train(type,goal) {
 const row=profile.expedition.army[type],army=E.armySummary(profile);
 const cost=E.trainingCost(type,1,profile);
 const n=Math.min(goal-((row?.trained??0)+(row?.merc??0)),E.WORLD.armyCap-army.total,
  Math.floor(profile.gold/cost.gold),Math.floor(profile.expedition.food/2));
 if(n<1)return;
 const result=apply(E.recruitTraining(profile,type,n));
 ledger.trainingGold+=result.cost.gold;
 ledger.trainingFood+=result.cost.food;
}
function prepare(tier) {
 camp();
 const cap=E.levelCap(profile);
 if(tier>=4){pursue('T24');pursue('X08');}
 if(tier>=5){
  for(const id of ['T26','X26','U17','U18','U19','U20','U16','T16','X15','T04','X16','X30','T30','B19'])
   pursue(id);
  for(const [type,n] of [[30,95],[31,45],[32,60],[33,50],[29,40]])train(type,n);
  // Keep the established main force and allocate earned funds across the new roster.
  grow(0,Math.min(cap,tier===5?33:cap),tier>=7?10:5,profile.gold*.58);
  for(const type of [30,31,32,33,29])grow(type,Math.min(cap,tier===5?12:tier===6?23:tier===7?36:48),4,profile.gold*.28);
 }else grow(0,tier===2?11:tier===3?18:26,4,profile.gold*.48);
 const goals={2:230,3:400,4:650,5:850,6:950,7:1000,8:1000};
 const other=E.armySummary(profile).rows.filter(row=>row.type!==0).reduce((sum,row)=>sum+row.count,0);
 train(0,goals[tier]-other);
 campSnapshots.push({tier,army:E.armySummary(profile).rows,gold:profile.gold,food:profile.expedition.food});
}
try {
 for (const id of ['event1','fort1','patrol1','event2','fort2','patrol2','event4','patrol3','fort3']) {
  if(id==='event1'||id.startsWith('fort'))invest();
  visit(id);
 }
 invest(4);
 goFrontier();
 for(let tier=2;tier<=8;tier++){
  prepare(tier);
  const target={2:120,3:235,4:430,5:630,6:800,7:870,8:920}[tier];
  const repeat=tier<=4?tier-1:tier===5?3:4;
  while(E.armySummary(profile).total<target||
   (tier>=6&&![30,31,32,33].every(type=>profile.expedition.army[type]?.deployed>0))){
   if(campSnapshots.filter(snapshot=>snapshot.tier===tier).length>=25)throw Error('Preparation limit tier '+tier);
   goFrontier(repeat);
   prepare(tier);
  }
  goFrontier();
 }
 const upper=battles.filter(b=>b.id==='frontier'&&b.tier>=6);
 if(upper.length!==3||!upper.every(b=>b.protectedFirearmTicks&&[30,31,32,33].every(type=>b.participated.includes(type))))
  throw Error('Chapter five four troop types and firearm protection must be exercised in all three upper tiers');
} catch(error) {
 console.error(error.stack);
 process.exitCode=1;
}
console.log(JSON.stringify({seed:profile.expedition.seed,battles,ledger,research,campSnapshots,
 frontierWins:profile.expedition.frontierWins,gold:profile.gold,food:profile.expedition.food,
 army:E.armySummary(profile).rows},null,2));
