import {performance} from 'node:perf_hooks';
import {fresh} from '../src/game.js';
import {normalizeExpeditionProfile,frontierStatus,beginEncounter,encounterArmy,FORTS,resourceSummary} from '../src/expedition.js';
import {normalizeProfile} from '../src/profile.js';
import {PLAYABLE_TREE_NODES} from '../src/tree-data.js';
import {transactTree} from '../src/tree-progression.js';
import {FieldBattle} from '../src/field-battle.js';
const results=[];
for(const mode of ['basic','advanced-researched'])for(let tier=1;tier<=8;tier++){
 let p=normalizeExpeditionProfile(normalizeProfile(fresh()));if(mode==='advanced-researched'){p.gold=p.materials=p.spirit=100000;let slot=0;for(const n of PLAYABLE_TREE_NODES)p=transactTree(p,{id:n.id,kind:{T:'research',X:'research',B:'build',U:'recruit'}[n.lane],...(n.lane==='B'?{slot:slot++}:{})}).profile;}p.expedition.forts=FORTS.map(f=>f.id);p.expedition.frontierWins=tier-1;p.expedition.player={x:1580,y:180};const f=frontierStatus(p),n=f.enemyCount,level=resourceSummary(p).levelCap,a=Math.ceil(n*.5),b=Math.floor(n*.25);p.expedition.army=Object.fromEntries([a,b,n-a-b].map((count,type)=>[mode==='advanced-researched'?[26,28,29][type]:type,{trained:count,merc:0,deployed:count,level,skill:10}]));
 const encounter=beginEncounter(p,'frontier','frontier').encounter,battle=new FieldBattle({player:encounter.army,enemy:encounterArmy(encounter),profile:p,initialCap:500,terrain:encounter.terrain,seed:encounter.seed});battle.start();const times=[];while(!battle.result){const start=performance.now();battle.advance(1/30);times.push(performance.now()-start);if(battle.time>245)throw Error('No terminal state')};times.sort((a,b)=>a-b);results.push({mode,tier,unitsEach:n,playerLevel:level,enemyLevel:f.difficulty,terrain:f.terrain,result:battle.result,survivors:battle.summary().survivors.reduce((n,a)=>n+a.count,0),seconds:battle.time,p95ms:times[Math.floor(times.length*.95)]});
}
console.log(JSON.stringify({timestamp:new Date().toISOString(),scope:'Node CPU balance probe, fixed60Hz simulation, equal-sized basic or prepared all80-research advanced roster at prior tier level cap and skill10. No active player skills. Not a natural economy playthrough or phone test.',results},null,2));
