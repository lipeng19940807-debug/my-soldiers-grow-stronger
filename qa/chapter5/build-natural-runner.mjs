import fs from 'node:fs';
let s=fs.readFileSync('qa/full-game-audit/frontier/replay.mjs','utf8').split('\ntry{\n baseline();')[0];
s=s.replace("import {writeFileSync} from 'node:fs';","import {writeFileSync,readFileSync,readdirSync,mkdirSync} from 'node:fs';\nimport {createHash} from 'node:crypto';\nconst seed=Number(process.env.SEED||7319),strategy=process.env.STRATEGY||'tech';\nconst hashSources=()=>Object.fromEntries(readdirSync('src').filter(f=>f.endsWith('.js')).sort().map(f=>[f,createHash('sha256').update(readFileSync('src/'+f)).digest('hex')]));");
s=s.replace("const {transactTree,treeHas}","const {transactTree,treeHas,CAMP_SLOTS}");
s=s.replace('p=normalizeProfile(fresh());mapTime', 'p=normalizeProfile(fresh());p.expedition.seed=seed;mapTime');
s=s.replace('tree:p.tree,production:p.expedition.production','treeCount:p.tree.learned.length+p.tree.recruited.length+Object.keys(p.tree.buildings).length');
s=s.replace('p=r.profile;return r;',"const delta=Object.fromEntries(Object.keys(ledger).map(k=>[k,(k==='food'?r.profile.expedition.food:(r.profile[k]??0))-(k==='food'?p.expedition.food:(p[k]??0))]));if(Object.values(delta).some(n=>n!==0))logs.push({kind:'transaction',message:r.message||r.status?.node?.id||'',delta,gold:r.profile.gold,food:r.profile.expedition.food});p=r.profile;return r;");
s=s.replace("const outDir='/Users/lipeng1/Documents/Codex/2026-11-08/soldiers-battlefield/source/qa/full-game-audit/frontier';", "const outDir=process.env.OUT_DIR||`${repo}/qa/chapter5/natural-${strategy}-${seed}`;mkdirSync(outDir,{recursive:true});");
s=s.replace("seed:7319,assumptions:","seed,strategy,startHashes:hashSources(),assumptions:");
s=s.replace("function checkpoint(name){report.last=summary();report.ledger=ledger;report.logs=logs;writeFileSync(outDir+'/route-results.json',JSON.stringify(report,null,2)+'\\n');writeFileSync(outDir+'/state-'+name+'.json',JSON.stringify({profile:p,mapTime,battleTime,logs},null,2)+'\\n');}","function checkpoint(name){report.last=summary();report.ledger=ledger;report.logs=logs;writeFileSync(outDir+'/route-results.json',JSON.stringify(report,null,2)+'\\n');writeFileSync(outDir+'/state-'+name+'.json',JSON.stringify({profile:p,mapTime,battleTime,ledger},null,2)+'\\n');}");
s=s.replace('Array.from({length:16}', 'Array.from({length:CAMP_SLOTS}');
// Patrols must be caught by walking, not an API call from an old coordinate.
s=s.replace("function walk(t){", "function walk(t){if(t.kind==='patrol'){for(let i=0;i<60000;i++){const live=E.getWorldEntities(p).find(x=>x.id===t.id);if(!live?.alive)return;tx(E.advanceWorld(p,1/60,{active:true,target:live}));mapTime+=1/60;if(p.expedition.pendingEncounter&&!fight())throw Error('Lost incidental patrol');}throw Error('Patrol chase timeout')} ");
s += `
report.assumptions=['Fresh engine simulation, not browser/human QA; default seed7319, seed7320/7321 initialization-only sensitivity fixtures.','Explicit 2400x1350, independent playerCap500/enemyCap500, old fixed covers550x300/450/600, skills whenever ready.','Real world stepping/collisions and real return to camp; no resources, position, victory injection or reload retries.','Original frontier policy until tier4; moving patrols followed to automatic collision, replacing historical manual nearby patrol beginEncounter.','No fifth-chapter nodes owned before tier4. Fixed two strategies: tech20 handgun+10 grenadier or mixed20 handgun+10 goldGuard, level10/skill2; no strategy search.'];
try{
 baseline();remember(1,'First frontier after three forts.');
 for(let i=0;i<2;i++){prepare(5,1,400);if(!frontier(true))throw Error('Early tier1 repeat failed');}
 prepare(5,1,400);if(!frontier(false))throw Error('Tier2 failed');remember(2,'Two tier1 repeats.');
 prepare(5,1,400);if(!frontier(true))throw Error('Extra tier1 failed');prepare(5,1,400);if(!frontier(false))throw Error('Tier3 failed');remember(3,'One more tier1 repeat.');prepare(5,1,400);
 let repeats=0;while(true){prepareLong(16,500);if(E.armySummary(p).total>=500&&p.expedition.army[0].level>=16)break;if(++repeats>10)throw Error('Tier4 preparation repeat budget');if(!battleTier(3))throw Error('Tier3 farming lost');}
 if(!battleTier())throw Error('Tier4 failed');remember(4,'Natural tier4 reached');checkpoint('tier4');
 camp();report.chapterBefore=summary();
 for(const lane of ['T','X','B','U'])for(let i=lane==='T'||lane==='X'?25:17;i<=(lane==='T'||lane==='X'?30:20);i++){const id=lane+String(i);if(!learn(id))throw Error('Could not purchase '+id);}
 report.chapterPurchased=summary();checkpoint('purchased');
 const plans=strategy==='tech'?[[30,20],[31,10]]:[[30,20],[32,10]];
 for(const [type,count]of plans){costTx('chapter5-train-'+type,()=>E.recruitTraining(p,type,count));upTo(type,10,2);if(p.expedition.army[type].level!==10||p.expedition.army[type].skill!==2)throw Error('Budget cannot meet predeclared level/skill');}
 report.preRepeat=summary();checkpoint('ready-repeat3');
 if(!battleTier(3))throw Error('Chapter5 repeat3 failed');report.postRepeat=summary();checkpoint('post-repeat3');
 report.ok=true;
}catch(error){report.ok=false;report.error=error.stack;}
report.finishedAt=new Date().toISOString();report.endHashes=hashSources();report.sourceStable=JSON.stringify(report.startHashes)===JSON.stringify(report.endHashes);checkpoint('final');console.log(JSON.stringify({ok:report.ok,error:report.error?.split('\\n')[0],seed,strategy,sourceStable:report.sourceStable,chapterBefore:report.chapterBefore,chapterPurchased:report.chapterPurchased,preRepeat:report.preRepeat,postRepeat:report.postRepeat,final:report.last,ledger}));
`;
fs.writeFileSync('qa/chapter5/natural-continuation.mjs',s);
