import {encounterSite} from '../../src/field-siege.js';
// Replay the supply-and-upgrade route with the same default formation and map as expedition-ui.
import {fresh} from '../../src/game.js';
import {normalizeProfile} from '../../src/profile.js';
import * as E from '../../src/expedition.js';
import {FieldBattle} from '../../src/field-battle.js';
import {WIDE_FIELD} from '../../src/field-geometry.js';
import {autoFormation} from '../../src/expedition-formation-ui.js';

// The direct route finances an earlier assault with more paid mercenaries and clears the pass patrol first.
const direct = process.argv.includes('--direct');
let profile = normalizeProfile(fresh());
const battles = [];
const ledger = {trainingGold:0,trainingFood:0,mercenaryGold:0,levelGold:0};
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
 for (let frame=0; !b.result; frame++) {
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
 battles.push({id:enc.targetId,initial:s.initial,dead:s.dead,seconds:Math.round(s.time),result:s.result,honors:profile.expedition.lastSettlement.report.honors?.awards??[]});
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
try {
 for (const id of ['event1','fort1','patrol1','event2','fort2','patrol2','event4','patrol3','fort3']) {
  if (id==='event1'||id.startsWith('fort')) invest();
  visit(id);
 }
 if (!direct) { invest(4); visit('frontier'); }
 apply(E.travelRegion(profile,'north'));
 for (const [id,level] of [['north-event-supply',4],['north-relay-west'],['north-event-cache',5],
  ...(direct ? [['north-patrol-pass',5]] : []),['north-pass',6],
  ['north-relay-east',8],['north-event-ambush',9],['north-patrol-watch',10],['north-watch',14],['north-relay-ridge',12],
  ['north-patrol-citadel',14],['north-citadel',14]]) {
  if(level) invest(level);
  visit(id);
 }
} catch (error) { console.error(error.message); process.exitCode=1; }
console.log(JSON.stringify({seed:profile.expedition.seed,route:direct?'direct-north':'via-frontier-one',formation:'auto',field:WIDE_FIELD,battles,ledger,
 forts:profile.expedition.forts,northForts:profile.expedition.north.forts,
 gold:profile.gold,food:profile.expedition.food,army:E.armySummary(profile).total},null,2));
