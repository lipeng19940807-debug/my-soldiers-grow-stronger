import {encounterSite,encounterUsesTactics} from '../../src/field-siege.js';
// Replay the supply-and-upgrade route with the same default formation and map as expedition-ui.
import {fresh} from '../../src/game.js';
import {normalizeProfile} from '../../src/profile.js';
import * as E from '../../src/expedition.js';
import {FieldBattle} from '../../src/field-battle.js';
import {WIDE_FIELD} from '../../src/field-geometry.js';
import {DESERT,NORTH_DESERT_EXIT,desertRegionEngine} from '../../src/region-desert.js';
import {NORTH} from '../../src/region-north.js';
import {TREE_BY_ID} from '../../src/tree-data.js';
import {transactTree,treeHas,CAMP_SLOTS} from '../../src/tree-progression.js';
import {autoFormation} from '../../src/expedition-formation-ui.js';

// The direct route finances an earlier assault with more paid mercenaries and clears the pass patrol first.
const direct = process.argv.includes('--direct');
const desert=process.argv.includes('--desert');
let profile = normalizeProfile(fresh());
const battles = [], regions=['valley'], purchases=[], desertSteps=[];
const ledger = {trainingGold:0,trainingFood:0,mercenaryGold:0,levelGold:0};
function apply(result) {
 if (!result.ok) throw Error(result.message);
 profile = result.profile;
 return result;
}
function fight() {
 const enc = profile.expedition.pendingEncounter;
 const b = new FieldBattle({...WIDE_FIELD, scenicField:true, profile, player:enc.army,
  site:encounterSite(enc),enemyTactics:encounterUsesTactics(enc), terrain:enc.terrain, seed:enc.seed,
  enemy:E.encounterArmy(enc), playerCap:E.WORLD.fieldCap, enemyCap:E.WORLD.fieldCap});
 b.arrangeEnemySquads();
 if (!b.deployFormation(autoFormation(b)) || !b.start()) throw Error('Invalid deployment');
 for (let frame=0; !b.result; frame++) {
  if(frame>18000)throw Error('Battle timed out '+enc.targetId);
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
 battles.push({id:enc.targetId,...(desert?{
  region:enc.region??'valley',enemy:E.encounterArmy(enc),participants:[...b.participatingTypes],
  synergies:[...b.fieldGrowth.synergies],terrain:enc.terrain,
 }:{}),initial:s.initial,dead:s.dead,seconds:Math.round(s.time),result:s.result,honors:profile.expedition.lastSettlement.report.honors?.awards??[]});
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
  ledger.levelGold += profile.gold - next.profile.gold;
  apply(next);
 }
 while (profile.gold>=8) {
  const army=E.armySummary(profile);
  const hire = army.merc < army.total*(direct ? .65 : .25);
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
function cross(to){
 apply(E.travelRegion(profile,to));
 regions.push(to);
}
function purchase(id) {
 if(treeHas(profile,id))return true;
 const node=TREE_BY_ID.get(id);
 if(![...node.requires,...node.built].every(purchase))return false;
 const kind={X:'research',T:'research',B:'build',U:'recruit'}[node.lane];
 const slot=Array.from({length:CAMP_SLOTS},(_,i)=>i).find(i=>!Object.values(profile.tree.buildings).includes(i));
 const result=transactTree(profile,{kind,id,slot});
 if(!result.ok)return false;
 purchases.push(id);
 apply(result);
 return true;
}
function prepareDesert(goal){
 walk(E.activeCamp(profile));
 apply(E.interact(profile,'camp','camp'));
 for(const id of ['T34','X33','T32','X36','U21','U22','U23','U24'])purchase(id);
 for(const type of [34,35,36,37]){
  const row=profile.expedition.army[type],wanted=Math.max(0,goal-(row?.trained??0));
  const n=Math.min(wanted,E.WORLD.armyCap-E.armySummary(profile).total,
   Math.floor(profile.gold/E.trainingCost(type,1,profile).gold),Math.floor(profile.expedition.food/2));
  if(n>0){
   const result=E.recruitTraining(profile,type,n);
   if(result.ok){
    ledger.trainingGold+=result.cost.gold;
    ledger.trainingFood+=result.cost.food;
    apply(result);
   }
  }
 }
 if(goal>=30)invest(18);
}
function lightBeacon(id){
 const target=find(id);walk(target);
 const revealed=profile.expedition.regions.desert.explored.length;
 const repaired=E.interact(profile,'outpost',id,'repair');
 if(repaired.ok)apply(repaired);
 else {
  apply(E.interact(profile,'outpost',id,'fight'));
  fight();
 }
 const after=profile.expedition.regions.desert.explored.length;
 if(after<=revealed)throw Error('Beacon did not extend permanent vision');
 const state=profile.expedition.regions.desert;
 if(desertRegionEngine.connectedOutposts(state).some(outpost=>outpost.id===id))
  apply(E.interact(profile,'outpost',id,'retreat'));
 desertSteps.push({beacon:id,revealed,after,settledBy:repaired.ok?'repair':'battle'});
}
function desertRoute(){
 walk(NORTH_DESERT_EXIT);
 cross('desert');
 visit('desert-supply');
 prepareDesert(3);
 lightBeacon('desert-beacon-west');
 visit('desert-salt-fort');
 prepareDesert(12);
 if(find('desert-convoy')?.alive)visit('desert-convoy');
 if(!profile.expedition.regions.desert.disruptedConvoys.includes('desert-convoy'))throw Error('Convoy still supplying citadel');
 visit('desert-cache');
 lightBeacon('desert-beacon-east');
 visit('desert-ash-fort');
 prepareDesert(30);
 visit('desert-citadel');
 const siege=battles.find(row=>row.id==='desert-citadel');
 if(!siege||!profile.expedition.regions.desert.forts.includes(DESERT.boss.id))throw Error('Final desert fort not cleared');
 if(![34,35,36,37].every(type=>siege.participants.includes(type))||!['thunderSiege','bannerVolley'].every(id=>siege.synergies.includes(id)))
  throw Error('Final siege must field all four Chapter 6 troops with both synergies');
 walk(DESERT.exit);cross('north');
 walk(NORTH.exit);cross('valley');
 walk(E.FORTS.at(-1));cross('north');
 walk(NORTH_DESERT_EXIT);cross('desert');
 if(!profile.expedition.regions.desert.forts.includes(DESERT.boss.id))throw Error('Province not preserved after return');
}
try {
 for (const id of ['event1','fort1','patrol1','event2','fort2','patrol2','event4','patrol3','fort3']) {
  if (id==='event1'||id.startsWith('fort')) invest();
  visit(id);
 }
 if (!direct) { invest(4); visit('frontier'); }
 cross('north');
 for (const [id,level] of [['north-event-supply',4],['north-relay-west'],['north-event-cache',5],
  ...(direct ? [['north-patrol-pass',5]] : []),['north-pass',6],
  ['north-relay-east',8],['north-event-ambush',9],['north-patrol-watch',10],['north-watch',14],['north-relay-ridge',12],
  ['north-patrol-citadel',14],['north-citadel',14]]) {
  if(level) invest(level);
  visit(id);
 }
 if(desert)desertRoute();
} catch (error) { console.error(error.message); process.exitCode=1; }
console.log(JSON.stringify({seed:profile.expedition.seed,route:desert?'three-regions':direct?'direct-north':'via-frontier-one',formation:'auto',field:WIDE_FIELD,battles,ledger,
 forts:profile.expedition.forts,northForts:profile.expedition.north.forts,
 gold:profile.gold,food:profile.expedition.food,army:E.armySummary(profile).total,
 ...(desert?{regions,purchases,desertSteps,desert:profile.expedition.regions?.desert}:{} )},null,2));
