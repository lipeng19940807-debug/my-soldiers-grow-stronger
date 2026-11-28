import test from 'node:test';
import assert from 'node:assert/strict';
import {ExpeditionCloudSave,CLOUD_SAVE_NOTICE} from '../src/expedition-cloud-save.js';
import {fresh} from '../src/game.js';
import {normalizeExpeditionProfile} from '../src/expedition.js';
import {normalizeTree} from '../src/tree-progression.js';
function setup({corrupt=false,failList=false,failWrite=false,hang=false,promise=false}={}){
 const files=new Map(),archives=[],calls=[];let time=100000;
 const cloud={getArchiveList(o){calls.push('list');if(failList)return o.fail({errno:400100,errMsg:'secret-token'});o.success({saves:archives});},createArchive(o){calls.push('create');if(hang)return;const a={uuid:'u'+archives.length,fileId:'f'+archives.length,name:o.archiveMetaData.name,metadata:{...o.archiveMetaData},data:files.get(o.archiveFilePath)};archives.push(a);if(promise)return Promise.resolve(a);o.success(a);},getArchiveData(o){calls.push('download');const a=archives.find(a=>a?.uuid===o.archiveUUID);files.set('tapfile://tmp/download',corrupt?'bad':a.data);o.success({filePath:'tapfile://tmp/download'});}};
 const fs={writeFile(o){calls.push('write');if(failWrite)return o.fail({errMsg:'secret'});files.set(o.filePath,o.data);o.success({});},readFile(o){calls.push('read');o.success({data:files.get(o.filePath)});}};
 const tap={env:{USER_DATA_PATH:'tapfile://usr'},getCloudSaveManager:()=>cloud,getFileSystemManager:()=>fs};
 return {client:new ExpeditionCloudSave({getTap:()=>tap,now:()=>time,timeoutMs:20}),tap,calls,archives,files,advance:()=>time+=61000};
}
const REGION_PREFIX='soldiers_regions_snapshot_',LEGACY_PREFIX='soldiers_snapshot_',REGION_FORMAT='soldiers.regions.snapshot';
const profile=()=>normalizeExpeditionProfile(normalizeTree(fresh()));
const legacyProfile=()=>{const p=profile();p.expedition.version=1;delete p.expedition.currentRegion;delete p.expedition.north;return p;};
const seedArchive=(s,{name=REGION_PREFIX+'fixture',format=REGION_FORMAT,version=1,p=profile()}={})=>{const archive={uuid:'u'+s.archives.length,fileId:'f'+s.archives.length,name,data:JSON.stringify({format,version,createdAt:100000,profile:p})};s.archives.push(archive);return archive;};
test('ordinary browser reports unavailable without touching local progress',async()=>{const c=new ExpeditionCloudSave({getTap:()=>undefined});assert.equal(c.capability().available,false);await assert.rejects(c.createSnapshot(profile()),e=>e.code==='unavailable');});
test('missing/throwing file APIs fail safely',()=>{assert.equal(new ExpeditionCloudSave({getTap:()=>({getCloudSaveManager(){throw Error('secret')}})}).capability().available,false);const s=setup();delete s.tap.env;assert.equal(s.client.capability().available,false);});
test('explicit confirmation is mandatory and cancellation writes nothing',async()=>{for(const confirm of [undefined,()=>false,()=> 'yes']){const s=setup();assert.deepEqual(await s.client.createSnapshot(profile(),{confirm}),{status:'cancelled'});assert.deepEqual(s.calls,['list']);}});
test('immutable snapshot is listed, confirmed, uploaded and read back',async()=>{const s=setup(),p=profile(),before=JSON.stringify(p);const result=await s.client.createSnapshot(p,{confirm(info){assert.equal(info.notice,CLOUD_SAVE_NOTICE);assert.equal(Object.isFrozen(info),true);s.calls.push('confirm');return true;}});assert.equal(result.status,'verified');assert.deepEqual(s.calls,['list','confirm','write','create','download','read']);assert.equal(JSON.stringify(p),before);assert.deepEqual((await s.client.readSnapshot(result.archive)).profile,p);assert.equal((await s.client.listSnapshots()).length,1);});
test('callback and Promise host APIs both work',async()=>{const s=setup({promise:true});assert.equal((await s.client.createSnapshot(profile(),{confirm:()=>true})).status,'verified');});
test('61 second gate, including separate controller instances sharing the host',async()=>{const s=setup();await s.client.createSnapshot(profile(),{confirm:()=>true});const other=new ExpeditionCloudSave({getTap:()=>s.tap,now:()=>100000});await assert.rejects(other.createSnapshot(profile(),{confirm:()=>true}),e=>e.code==='cooldown');s.advance();await s.client.createSnapshot(profile(),{confirm:()=>true});assert.equal(s.archives.length,2);assert.notEqual(s.archives[0].name,s.archives[1].name);});
test('same-controller and same-host concurrent confirmation cannot double upload',async()=>{const s=setup();let resolve;const pending=s.client.createSnapshot(profile(),{confirm:()=>new Promise(r=>resolve=r)});await new Promise(r=>setTimeout(r,0));await assert.rejects(s.client.createSnapshot(profile(),{confirm:()=>true}),e=>e.code==='busy');const other=new ExpeditionCloudSave({getTap:()=>s.tap});await assert.rejects(other.createSnapshot(profile(),{confirm:()=>true}),e=>e.code==='busy');resolve(true);await pending;assert.equal(s.archives.length,1);});
test('list and filesystem failures prevent upload and hide raw host messages',async()=>{for(const options of [{failList:true},{failWrite:true}]){const s=setup(options);await assert.rejects(s.client.createSnapshot(profile(),{confirm:()=>true}),e=>!e.message.includes('secret'));assert.equal(s.calls.includes('create'),false);}});
test('readback mismatch/timeout are uncertain and cannot be blindly retried',async()=>{for(const options of [{corrupt:true},{hang:true}]){const s=setup(options);await assert.rejects(s.client.createSnapshot(profile(),{confirm:()=>true}),e=>e.code==='uncertain');s.advance();await assert.rejects(s.client.createSnapshot(profile(),{confirm:()=>true}),e=>e.code==='uncertain');assert.equal(s.calls.filter(x=>x==='create').length,1);}});
test('unknown private fields and malformed profiles are refused before any host call',async()=>{for(const p of [{...profile(),sessionToken:'private'},{...profile(),gold:-1},(()=>{const p=profile();p.expedition.player.email='private';return p;})()]){const s=setup();await assert.rejects(s.client.createSnapshot(p,{confirm:()=>true}),e=>e.code==='invalid');assert.deepEqual(s.calls,[]);}});
test('snapshot count includes legacy, regional and mixed backups without deletion',async()=>{for(const legacyCount of [0,10,20]){const s=setup();for(let i=0;i<20;i++)s.archives.push(Object.freeze({name:(i<legacyCount?LEGACY_PREFIX:REGION_PREFIX)+i,data:'preserved-'+i}));const before=JSON.stringify(s.archives);await assert.rejects(s.client.createSnapshot(profile(),{confirm:()=>true}),e=>e.code==='quota'&&e.message.includes('新旧版本合计'));assert.equal(JSON.stringify(s.archives),before);assert.deepEqual(s.calls,['list']);}});
test('unrelated or malformed names do not crash or consume this game snapshot quota',async()=>{const s=setup();for(let i=0;i<19;i++)s.archives.push({name:LEGACY_PREFIX+i,data:'old-'+i});s.archives.push({name:'other_game_snapshot'},{name:42},{name:null},null);assert.equal((await s.client.createSnapshot(profile(),{confirm:()=>true})).status,'verified');assert.equal((await s.client.listSnapshots()).length,1);s.advance();await assert.rejects(s.client.createSnapshot(profile(),{confirm:()=>true}),e=>e.code==='quota');assert.equal(s.calls.filter(x=>x==='create').length,1);});
test('invalid download format is never restored',async()=>{const s=setup({corrupt:true}),archive=seedArchive(s);await assert.rejects(s.client.readSnapshot(archive),e=>e.code==='invalid');assert.deepEqual(s.calls,['download','read']);});
test('mock cloud roundtrip retains north progress and pending encounter without local restore',async()=>{const {FORTS,travelRegion,beginEncounter}=await import('../src/expedition.js');const {NORTH}=await import('../src/region-north.js');let p=profile();p.expedition.forts=FORTS.map(f=>f.id);p.expedition.player={x:FORTS[2].x,y:FORTS[2].y};p=travelRegion(p,'north').profile;p.expedition.north.events=[NORTH.events[0].id];p.expedition.north.outposts=[NORTH.outposts[0].id];p.expedition.north.retreatId=NORTH.outposts[0].id;p.expedition.north.player={x:NORTH.forts[0].x,y:NORTH.forts[0].y};p=beginEncounter(p,'fort',NORTH.forts[0].id).profile;const before=JSON.stringify(p),s=setup(),r=await s.client.createSnapshot(p,{confirm:()=>true});assert.equal(r.status,'verified');assert.deepEqual((await s.client.readSnapshot(r.archive)).profile,p);assert.equal(JSON.stringify(p),before);assert.equal(p.expedition.pendingEncounter.region,'north')});

test('region snapshots cannot enter the stable legacy client list or overwrite legacy archives',async()=>{
 const s=setup(),legacy=Object.freeze(seedArchive(s,{name:LEGACY_PREFIX+'stable',format:'soldiers.snapshot',p:legacyProfile()})),before=JSON.stringify(legacy);
 const result=await s.client.createSnapshot(profile(),{confirm:()=>true}),created=s.archives[1];
 assert.equal(result.status,'verified');assert.equal(created.name.startsWith(REGION_PREFIX),true);assert.equal(created.name.startsWith(LEGACY_PREFIX),false);
 assert.notEqual(created.uuid,legacy.uuid);assert.notEqual(created.fileId,legacy.fileId);assert.notEqual(created.name,legacy.name);assert.equal(JSON.stringify(legacy),before);assert.equal(s.archives[0],legacy);
 // The old client uses exactly this prefix filter. It must see only its old file.
 assert.deepEqual(s.archives.filter(a=>a.name.startsWith(LEGACY_PREFIX)),[legacy]);
 assert.deepEqual((await s.client.listSnapshots()).map(a=>a.name),[created.name]);
 const envelope=JSON.parse(created.data);assert.equal(envelope.format,REGION_FORMAT);assert.equal(envelope.version,1);assert.equal(envelope.profile.schema,1);assert.equal(envelope.profile.expedition.version,2);assert.equal(created.metadata.extra,REGION_FORMAT+'.v1');
 assert.deepEqual((await s.client.readSnapshot(result.archive)).profile,envelope.profile);
});
test('strict regional reader refuses old names before requesting legacy cloud content',async()=>{
 const s=setup(),legacy=seedArchive(s,{name:LEGACY_PREFIX+'stable',format:'soldiers.snapshot',p:legacyProfile()}),before=JSON.stringify(legacy);
 assert.deepEqual(await s.client.listSnapshots(),[]);assert.deepEqual(s.calls,['list']);s.calls.length=0;
 for(const archive of [legacy,{...legacy,name:undefined},{...legacy,name:'unrelated'}])await assert.rejects(s.client.readSnapshot(archive),e=>e.code==='invalid');
 assert.deepEqual(s.calls,[]);assert.equal(JSON.stringify(legacy),before);
});
test('region envelope, version and expedition v2 must match on both upload and read',async()=>{
 const invalidProfiles=[legacyProfile(),{...profile(),schema:2},{...profile(),expedition:undefined}];
 for(const p of invalidProfiles){const s=setup();await assert.rejects(s.client.createSnapshot(p,{confirm:()=>true}),e=>e.code==='invalid');assert.deepEqual(s.calls,[]);}
 for(const options of [{format:'soldiers.snapshot'},{format:'unrelated'},{version:2},...invalidProfiles.map(p=>({p}))]){const s=setup(),archive=seedArchive(s,options),before=JSON.stringify(archive);await assert.rejects(s.client.readSnapshot(archive),e=>e.code==='invalid');assert.deepEqual(s.calls,['download','read']);assert.equal(JSON.stringify(archive),before);}
});

test('mock cloud roundtrip retains battle experience, the settled report and scout respawn deadline',async()=>{
 const {beginEncounter,settleEncounter}=await import('../src/expedition.js');
 let p=profile();const scout=p.expedition.patrols.find(x=>x.id==='scout1');p.expedition.player={x:scout.x,y:scout.y};
 p.expedition.army[0].battleXp=26;
 const start=beginEncounter(p,'patrol','scout1');assert.ok(start.ok);p=start.profile;
 const settled=settleEncounter(p,{id:p.expedition.pendingEncounter.id,result:'win',participatingTypes:[0],tactics:{controlledObjectives:0,zeroLossSquads:[1]},survivors:[{type:0,count:9,merc:0},{type:1,count:6,merc:0},{type:2,count:6,merc:0}]});assert.ok(settled.ok);p=settled.profile;
 assert.equal(p.expedition.army[0].battleXp,4);
 assert.equal(p.expedition.lastSettlement.report.rows[0].levelAfter,2);
 assert.deepEqual(p.expedition.army[0].veteran,{wins:1,flawless:0});
 assert.deepEqual(p.expedition.lastSettlement.report.rows[0].veteran,p.expedition.army[0].veteran);
 assert.ok(p.expedition.patrols.find(x=>x.id==='scout1').respawnAt>0);assert.equal(p.expedition.lastSettlement.report.survivors,21);
 const s=setup(),before=JSON.stringify(p),r=await s.client.createSnapshot(p,{confirm:()=>true});assert.equal(r.status,'verified');
 assert.deepEqual((await s.client.readSnapshot(r.archive)).profile,p);assert.equal(JSON.stringify(p),before);
 assert.equal(s.calls.filter(x=>x==='create').length,1);
 const illegal=structuredClone(p),isolated=setup();
 illegal.expedition.lastSettlement.report.rows[0].veteran.unrelated='private';
 await assert.rejects(isolated.client.createSnapshot(illegal,{confirm:()=>true}),e=>e.code==='invalid');
 assert.deepEqual(isolated.calls,[]);
});
test('report cloud allowlist still rejects nested unrelated fields before transmission',async()=>{
 const {beginEncounter,settleEncounter,FORTS}=await import('../src/expedition.js');let p=profile();p.expedition.player={x:FORTS[0].x,y:FORTS[0].y};p=beginEncounter(p,'fort','fort1').profile;p=settleEncounter(p,{id:p.expedition.pendingEncounter.id,result:'loss',survivors:[]}).profile;
 for(const mutate of [r=>r.sessionToken='private',r=>r.rows[0].email='private',r=>r.loot.secret='private']){const q=structuredClone(p);mutate(q.expedition.lastSettlement.report);const s=setup();await assert.rejects(s.client.createSnapshot(q,{confirm:()=>true}),e=>e.code==='invalid');assert.deepEqual(s.calls,[])}
});

test('chapter-five buildings and stable unit IDs survive strict mock cloud snapshots',async()=>{
 const {PLAYABLE_TREE_NODES}=await import('../src/tree-data.js'),{transactTree}=await import('../src/tree-progression.js'),{recruitTraining}=await import('../src/expedition.js');
 let p={...profile(),gold:100000,materials:100000,spirit:100000},slot=0;for(const n of PLAYABLE_TREE_NODES.filter(node=>node.chapter<5)){const r=transactTree(p,{id:n.id,kind:n.lane==='B'?'build':n.lane==='U'?'recruit':'research',slot:n.lane==='B'?slot++:undefined});assert.ok(r.ok);p=r.profile}
 for(let type=30;type<=33;type++){const r=recruitTraining(p,type,2);assert.ok(r.ok);p=r.profile}
 const s=setup(),before=JSON.stringify(p),r=await s.client.createSnapshot(p,{confirm:()=>true});assert.equal(r.status,'verified');const q=(await s.client.readSnapshot(r.archive)).profile;assert.deepEqual(q,p);assert.equal(Object.keys(q.tree.buildings).length,20);assert.equal(q.expedition.army[33].trained,2);assert.equal(JSON.stringify(p),before);
});

test('mock cloud roundtrip keeps an open themed frontier encounter and its exact roster',async()=>{
 const {FORTS,beginEncounter,encounterArmy}=await import('../src/expedition.js');
 const p=profile();
 p.expedition.forts=FORTS.map(fort=>fort.id);
 p.expedition.player={x:FORTS[2].x,y:FORTS[2].y};
 p.expedition.frontierWins=7;
 const start=beginEncounter(p,'frontier','frontier');
 assert.ok(start.ok);
 const s=setup();
 const saved=await s.client.createSnapshot(start.profile,{confirm:()=>true});
 const loaded=await s.client.readSnapshot(saved.archive);
 assert.deepEqual(loaded.profile,start.profile);
 assert.deepEqual(encounterArmy(loaded.profile.expedition.pendingEncounter),encounterArmy(start.encounter));
});

test('mock cloud keeps unlocked desert, a settled convoy, and an open citadel roster',async()=>{
 const {FORTS,travelRegion,beginEncounter,settleEncounter}=await import('../src/expedition.js');
 const {NORTH,northComplete}=await import('../src/region-north.js');
 const {DESERT,NORTH_DESERT_EXIT}=await import('../src/region-desert.js');
 let p=profile();
 p.expedition.forts=FORTS.map(fort=>fort.id);
 p.expedition.north=northComplete(p.expedition.north,'fort',NORTH.boss.id);
 p.expedition.currentRegion='north';
 p.expedition.north.player={x:NORTH_DESERT_EXIT.x,y:NORTH_DESERT_EXIT.y};
 const entered=travelRegion(p,'desert');assert.ok(entered.ok,entered.message);p=entered.profile;
 const convoy=p.expedition.regions.desert.patrols.find(row=>row.id==='desert-convoy');
 p.expedition.regions.desert.player={x:convoy.x,y:convoy.y};
 const battle=beginEncounter(p,'patrol',convoy.id);assert.ok(battle.ok);
 const won=settleEncounter(battle.profile,{id:battle.encounter.id,result:'win',survivors:battle.encounter.army});
 assert.ok(won.ok);p=won.profile;
 p.expedition.regions.desert.player={x:DESERT.boss.x,y:DESERT.boss.y};
 const siege=beginEncounter(p,'fort',DESERT.boss.id);assert.ok(siege.ok);
 const s=setup(),r=await s.client.createSnapshot(siege.profile,{confirm:()=>true});
 assert.deepEqual((await s.client.readSnapshot(r.archive)).profile,siege.profile);
 assert.deepEqual(siege.profile.expedition.regions.desert.disruptedConvoys,[convoy.id]);
 assert.equal(siege.profile.expedition.lastSettlement.report.region,'desert');
 const {resultMarkup}=await import('../src/expedition-panels.js');
 assert.match(resultMarkup(siege.profile),/赤沙辎重队/);
 assert.equal(siege.encounter.enemyCount,DESERT.boss.enemyCount-70);
});
