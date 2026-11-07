import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const root='/Users/lipeng1/Documents/Codex/2026-11-07/soldiers-world-feedback/source',d='/tmp/soldier-longline-85d8625-20261107/successful-route/';
const {FieldBattle}=await import(pathToFileURL(root+'/src/field-battle.js')),{treeHealingTarget,treeHealAmount}=await import(pathToFileURL(root+'/src/tree-battle.js')),{UNITS}=await import(pathToFileURL(root+'/src/game.js')),{encounterArmy}=await import(pathToFileURL(root+'/src/expedition.js'));
const r=JSON.parse(readFileSync(d+'route-results.json','utf8'));
const report={createdAt:new Date().toISOString(),commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),sourceRoot:root,sourceHashes:execFileSync('shasum',['-a','256','src/field-battle.js','src/tree-battle.js'],{cwd:root,encoding:'utf8'}).trim(),scope:'Two recorded earned battles replayed with read-only measurement wrappers. Baselines must exactly match recorded time/deaths. The explicitly labelled ablations disable mechanics in memory only to explain causality; they are not natural-progression evidence and never alter source or saves.',runs:[]};
for(const tier of [6,8])for(const mode of ['baseline','no-player-medic-healing','no-commander-bonus','no-player-global-heal']){
 const log=r.logs.find(b=>b.kind==='battle'&&b.id==='frontier'&&b.tier===tier),saved=JSON.parse(readFileSync(d+'state-tier'+tier+'.json','utf8')).profile;
 const profile=structuredClone(saved);profile.xp=mode==='no-commander-bonus'?0:log.before.xp;profile.tree=structuredClone(log.before.tree);
 const player=log.before.rows.filter(x=>x.count).map(x=>({type:x.type,count:x.count,level:x.level,skill:x.skill})),enemy=encounterArmy({kind:'frontier',difficulty:log.encounterDifficulty,enemyCount:log.initial[1]});
 const b=new FieldBattle({player,enemy,initialCap:500,profile,terrain:tier===6?'plain':'bridge',seed:log.seed}),stats={medicHealing:[0,0],medicNominal:[0,0],medicCasts:[0,0],maxMedicRange:[0,0],globalHeal:0,globalHealCasts:0,damageTaken:[0,0]};
 const baseSupport=b.support,baseSkill=b.useSkill,baseHit=b.hit;
 b.support=function(u){if(mode==='no-player-medic-healing'&&!u.side&&u.type===29)return false;const target=u.type===29&&u.clock<=0?treeHealingTarget(this,u):null,before=target?.hp,nominal=target?treeHealAmount(this,u)*u.maxHp/UNITS[u.type].hp:0,distance=target?Math.hypot(u.x-target.x,u.y-target.y):0;const ok=baseSupport.call(this,u);if(ok&&target){stats.medicHealing[u.side]+=target.hp-before;stats.medicNominal[u.side]+=nominal;stats.medicCasts[u.side]++;stats.maxMedicRange[u.side]=Math.max(stats.maxMedicRange[u.side],distance);}return ok;};
 b.useSkill=function(kind){if(mode==='no-player-global-heal'&&kind==='heal')return false;const hp=kind==='heal'?this.units.filter(u=>!u.side&&u.hp>0).reduce((s,u)=>s+u.hp,0):0,ok=baseSkill.call(this,kind);if(ok&&kind==='heal'){stats.globalHealCasts++;stats.globalHeal+=this.units.filter(u=>!u.side&&u.hp>0).reduce((s,u)=>s+u.hp,0)-hp;}return ok;};
 b.hit=function(u,t,m){const hp=t?.hp??0;const result=baseHit.call(this,u,t,m);if(t&&hp>0)stats.damageTaken[t.side]+=Math.min(hp,Math.max(0,hp-t.hp));return result;};
 for(const y of [300,450,600])b.deployCover(550,y);b.start();while(!b.result){b.useSkill('rally');b.useSkill('heal');b.advance(1/60);}
 const s=b.summary(),entry={tier,mode,player,enemy,commanderBonusPercent:mode==='no-commander-bonus'?0:Math.min(79,Math.floor(log.before.xp/120))*2.5,result:s.result,dead:s.dead,time:s.time,stats,baselineMatches:mode==='baseline'?JSON.stringify(s.dead)===JSON.stringify(log.dead)&&Math.abs(s.time-log.battleSeconds)<1e-9:undefined};report.runs.push(entry);console.log(JSON.stringify(entry));
}
writeFileSync(d+'healing-analysis.json',JSON.stringify(report,null,2)+'\n');
