import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {normalizeProfile} from '../../src/profile.js';
import {SaveStore,validate} from '../../src/save.js';
const oldRoot='/Users/lipeng1/Documents/Codex/2026-11-07/soldiers-world-overhaul/source';
const load=f=>import(pathToFileURL(oldRoot+'/src/'+f));
const {fresh}=await load('game.js'),old=await load('expedition.js'),oldProfile=await load('profile.js'),oldSave=await load('save.js');
class Memory{map=new Map();getItem(k){return this.map.get(k)??null}setItem(k,v){this.map.set(k,String(v))}}
const make=()=>oldProfile.normalizeProfile(fresh());
const samples=[{name:'fresh-050',p:make()}];
let p=old.recruitTraining(make(),0,10).profile;p.expedition.player={x:old.FORTS[0].x,y:old.FORTS[0].y};p=old.beginEncounter(p,'fort','fort1').profile;samples.push({name:'pending-fort-050',p});
const won=old.settleEncounter(p,{id:p.expedition.pendingEncounter.id,result:'win',survivors:p.expedition.pendingEncounter.army.map(a=>({type:a.type,count:a.count-1,merc:0}))});assert.ok(won.ok);samples.push({name:'settled-fort-050',p:won.profile});
const high=make();high.gold=999999;high.materials=999;high.spirit=999;high.expedition.forts=old.FORTS.map(f=>f.id);high.expedition.food=999999;high.expedition.army={0:{trained:500,merc:0,deployed:500,level:10,skill:10},1:{trained:500,merc:0,deployed:500,level:10,skill:10}};samples.push({name:'high-inventory-fixture-050',p:high});
const checks=[];
for(const {name,p} of samples){assert.ok(oldSave.validate(p));const memory=new Memory(),legacy=new oldSave.SaveStore(memory,'dadao.test.save');legacy.load();assert.ok(legacy.save(p));const raw=JSON.stringify(p),current=new SaveStore(memory,'dadao.test.save'),migrated=normalizeProfile(current.load());assert.ok(validate(migrated));assert.deepEqual(migrated,p,'migration must retain every field');assert.equal(JSON.stringify(p),raw);for(let i=0;i<30;i++){assert.ok(current.save(migrated));assert.deepEqual(new SaveStore(memory,'dadao.test.save').load(),migrated)}checks.push({name,oldBytes:Buffer.byteLength(raw),newBytes:Buffer.byteLength(JSON.stringify(migrated)),gold:migrated.gold,food:migrated.expedition.food,forts:migrated.expedition.forts,pending:!!migrated.expedition.pendingEncounter,allFieldsRetained:true,consecutiveSaves:30,journalKeys:memory.map.size});}
const report={createdAt:new Date().toISOString(),oldCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:oldRoot,encoding:'utf8'}).trim(),candidateCommit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),scope:'Actual old 0.5.0 source to current SaveStore/normalizeProfile using isolated memory only, not platform/origin migration or real phone',fixtures:'Pending and settled battles are controlled test outcomes. High inventory is an explicitly seeded fixture, not earned progression.',checks};fs.writeFileSync('qa/refinement/upgrade-050.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
