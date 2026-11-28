import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fresh,UNITS,unitAvailable} from '../src/game.js';
import {normalizeProfile} from '../src/profile.js';
import {PLAYABLE_TREE_NODES,TREE_BY_ID} from '../src/tree-data.js';
import {transactTree,treeStatus,treeProgress,validateTree,CAMP_SLOTS} from '../src/tree-progression.js';
import {CHAPTER6_ART,treeArtFrame,treeUnitArt} from '../src/tree-art-frames.js';
import {activeExpeditionSynergies} from '../src/expedition-synergies.js';
import {expeditionCampEra} from '../src/expedition-camp.js';
import {recruitTraining,armySummary} from '../src/expedition.js';
import {validate} from '../src/save.js';

function study(profile,node,slot){
 const kind={T:'research',X:'research',B:'build',U:'recruit'}[node.lane];
 const result=transactTree(profile,{id:node.id,kind,slot});
 assert.ok(result.ok,node.id+' · '+result.reason);
 return result.profile;
}
const newProfile=()=>({...normalizeProfile(fresh()),gold:100000,materials:100000,spirit:100000});

test('chapter six completes twenty paid nodes, preserves original plots and unlocks four stable IDs',()=>{
 let profile=newProfile(),slot=0;
 for(const node of PLAYABLE_TREE_NODES.filter(n=>n.chapter<5)){
  profile=study(profile,node,node.lane==='B'?slot++:undefined);
 }
 assert.equal(treeProgress(profile),100);
 const legacy=structuredClone(profile);
 assert.ok(validate(normalizeProfile(legacy)));
 assert.equal(CAMP_SLOTS,24);
 assert.equal(treeStatus(profile,'T37').state,'planned');
 for(const node of PLAYABLE_TREE_NODES.filter(n=>n.chapter===5)){
  profile=study(profile,node,node.lane==='B'?slot++:undefined);
 }
 assert.equal(treeProgress(profile),120);
 assert.equal(expeditionCampEra(profile).art,'rifle');
 for(const [id,index] of Object.entries(legacy.tree.buildings))assert.equal(profile.tree.buildings[id],index);
 assert.deepEqual(['B21','B22','B23','B24'].map(id=>profile.tree.buildings[id]),[20,21,22,23]);
 assert.deepEqual(UNITS.slice(34).map(unit=>unit.treeId),['U21','U22','U23','U24']);
 assert.ok(activeExpeditionSynergies(profile).some(pair=>pair.name==='雷火破垒'));
 assert.ok(activeExpeditionSynergies(profile).some(pair=>pair.name==='战旗齐射'));
 for(let type=34;type<=37;type++){
  assert.equal(unitAvailable(legacy,type),false);
  assert.equal(unitAvailable(profile,type),true);
  const trained=recruitTraining(profile,type,2);
  assert.ok(trained.ok);
  profile=trained.profile;
 }
 assert.equal(armySummary(profile).total,32);
 assert.ok(validate(profile));
});

test('forged paid sixth and future chapter records do not normalize into a writable save',()=>{
 for(const add of [
  p=>p.tree.learned.push('T34'),
  p=>p.tree.buildings.B24=23,
  p=>p.tree.recruited.push('U24'),
  p=>p.tree.learned.push('T37'),
  p=>p.tree.recruited.push('U25'),
  p=>p.tree.blueprints.push('B25'),
 ]){
  const p=newProfile();add(p);
  assert.equal(validateTree(p.tree),false);
  assert.equal(validate(p),false);
 }
 assert.equal(transactTree(newProfile(),{id:'T37',kind:'research'}).ok,false);
 assert.equal(treeStatus(newProfile(),'T31').state,'locked');
});

test('all twenty sixth chapter sprites are unique, have in-bounds frames and resolve by unit ID',()=>{
 const png=readFileSync(new URL('../public/assets/tree/chapter6-atlas.png',import.meta.url));
 const w=png.readUInt32BE(16),h=png.readUInt32BE(20);
 const assets=Object.entries(CHAPTER6_ART);
 assert.equal(assets.length,20);
 assert.equal(new Set(assets.map(([,entry])=>JSON.stringify(entry.frame))).size,20);
 for(const [id,entry] of assets){
  assert.equal(TREE_BY_ID.get(id).chapter,5);
  assert.equal(treeArtFrame(id),entry);
  const f=entry.frame;
  assert.ok(f.w>0&&f.h>0&&f.x>=0&&f.y>=0&&f.x+f.w<=w&&f.y+f.h<=h,id);
  if(id.startsWith('U'))assert.equal(treeUnitArt(13+Number(id.slice(1))),entry);
 }
});
