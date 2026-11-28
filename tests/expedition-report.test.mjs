import test from 'node:test';
import assert from 'node:assert/strict';
import {fresh} from '../src/game.js';
import {normalizeProfile} from '../src/profile.js';
import {normalizeExpeditionProfile,beginEncounter,settleEncounter,FORTS,validateExpedition,upgradeUnit} from '../src/expedition.js';
import {savedBattleReport,validateBattleReport} from '../src/expedition-report.js';
import {briefingMarkup,resultMarkup,expeditionGoal,campaignMarkup} from '../src/expedition-panels.js';
import {NORTH} from '../src/region-north.js';
import {validate} from '../src/save.js';
import {createTestSaveStore} from './helpers/save-session.mjs';
const SaveStore=await createTestSaveStore(['test']);
class Memory{map=new Map();fail=false;silent=false;getItem(k){return this.map.get(k)??null}setItem(k,v){if(this.fail)throw Error('QuotaExceededError');if(!this.silent)this.map.set(k,v)}removeItem(k){this.map.delete(k)}}
function pending(){const p=normalizeExpeditionProfile(normalizeProfile(fresh()));p.expedition.player={x:FORTS[0].x,y:FORTS[0].y};return beginEncounter(p,'fort','fort1').profile}
function settle(p=pending(),result='win'){return settleEncounter(p,{id:p.expedition.pendingEncounter.id,result,survivors:[{type:0,count:6,merc:0},{type:1,count:4,merc:0}]})}
function settleWithXp(p,result,participatingTypes){
 return settleEncounter(p,{id:p.expedition.pendingEncounter.id,result,participatingTypes,
  survivors:p.expedition.pendingEncounter.army.map(({type,count,merc})=>({type,count,merc}))});
}
test('battle experience levels only participating types and stays on the saved receipt',()=>{
 const p=pending();
 p.expedition.army[0].battleXp=26;
 const r=settleWithXp(p,'win',[0,1]);
 assert.ok(r.ok,r.message);
 assert.equal(r.profile.expedition.army[0].level,2);
 assert.equal(r.profile.expedition.army[0].battleXp,4);
 assert.equal(r.profile.expedition.army[1].battleXp,14);
 assert.equal(r.profile.expedition.army[2].battleXp,undefined);
 assert.equal(p.expedition.army[0].level,1);
 assert.equal(savedBattleReport(r.profile).rows[0].battleXpGained,14);
 assert.match(resultMarkup(r.profile),/棍棒勇士 \+14 经验 · 1 → 2 级/);
 assert.equal(settleEncounter(r.profile,{id:p.expedition.pendingEncounter.id}).ok,false);
 const storage=new Memory(),store=new SaveStore(storage,'test');
 store.load();assert.ok(store.save(p));storage.fail=true;assert.equal(store.save(r.profile),false);
 const reopened=new SaveStore(storage,'test'),unchanged=reopened.load();
 assert.equal(unchanged.expedition.army[0].battleXp,26);
 storage.fail=false;assert.ok(reopened.save(settleWithXp(unchanged,'win',[0,1]).profile));
 const restored=new SaveStore(storage,'test').load();
 assert.equal(restored.expedition.army[0].battleXp,4);
 assert.deepEqual(savedBattleReport(restored),savedBattleReport(r.profile));
});
test('loss gives reduced experience, retreat gives none and invalid participation is rejected',()=>{
 const p=pending();
 assert.equal(settleWithXp(p,'loss',[0]).profile.expedition.army[0].battleXp,4);
 assert.equal(settleWithXp(p,'retreat',[0]).profile.expedition.army[0].battleXp,undefined);
 for(const types of [[0,0],[30],null])assert.equal(settleWithXp(p,'win',types).ok,false);
});
test('experience banks at the campaign cap and gold upgrades preserve it',()=>{
 let p=normalizeExpeditionProfile(normalizeProfile(fresh()));
 p.gold=1000;
 Object.assign(p.expedition.army[0],{level:3,battleXp:40});
 const scout=p.expedition.patrols.find(row=>row.id==='scout1');
 p.expedition.player={x:scout.x,y:scout.y};
 p=beginEncounter(p,'patrol',scout.id).profile;
 const capped=settleWithXp(p,'win',[0]).profile;
 assert.equal(capped.expedition.army[0].level,3);
 assert.equal(capped.expedition.army[0].battleXp,44);
 assert.equal(savedBattleReport(capped).rows[0].battleXpGained,4);
 capped.expedition.player={x:FORTS[0].x,y:FORTS[0].y};
 const fort=beginEncounter(capped,'fort',FORTS[0].id).profile;
 const upgraded=settleWithXp(fort,'win',[0]).profile;
 assert.equal(upgraded.expedition.army[0].level,4);
 assert.equal(upgraded.expedition.army[0].battleXp,14);
 const paid=upgradeUnit(upgraded,0);
 assert.ok(paid.ok);
 assert.equal(paid.profile.expedition.army[0].level,5);
 assert.equal(paid.profile.expedition.army[0].battleXp,14);
});
test('receipt derives each original type and actual credited rewards once',()=>{const p=pending(),before=JSON.stringify(p),r=settle(p),report=savedBattleReport(r.profile);assert.ok(r.ok);assert.equal(JSON.stringify(p),before);assert.equal(report.initial,24);assert.equal(report.survivors,10);assert.deepEqual(report.rows.map(x=>[x.type,x.initial,x.survivors]),[[0,12,6],[1,6,4],[2,6,0]]);assert.deepEqual(report.loot,r.loot);assert.ok(validate(r.profile));assert.equal(settleEncounter(r.profile,{id:p.expedition.pendingEncounter.id,result:'win',survivors:[]}).ok,false)});
test('loss and retreat retain losses but never manufacture rewards',()=>{for(const result of ['loss','retreat']){const r=settle(pending(),result);assert.ok(r.ok);assert.deepEqual(Object.values(savedBattleReport(r.profile).loot),[0,0,0,0,0]);assert.equal(savedBattleReport(r.profile).survivors,10)}});
test('capped wallet receipt displays only actual newly received resources',()=>{const p=pending();p.gold=p.materials=p.spirit=p.xp=p.expedition.food=1e9;const r=settle(p);assert.deepEqual(Object.values(savedBattleReport(r.profile).loot),[0,0,0,0,0]);assert.doesNotMatch(resultMarkup(r.profile),/金币<\/dt><dd>\+/)});
test('old files with no receipt remain valid and never invent history',()=>{const p=pending();p.expedition.pendingEncounter=null;p.expedition.lastSettlement={id:'old',result:'win'};const restored=normalizeExpeditionProfile(p);assert.ok(validate(restored));assert.equal(savedBattleReport(restored),null);assert.doesNotMatch(briefingMarkup(restored),/最近战报/);assert.equal(savedBattleReport(undefined),null)});
test('receipt survives serialization and thirty journal saves with bounded storage',()=>{const m=new Memory(),store=new SaveStore(m,'test');store.load();const p=settle().profile;assert.ok(store.save(p));for(let n=0;n<30;n++){p.gold++;assert.ok(store.save(p))}const q=new SaveStore(m,'test').load();assert.deepEqual(savedBattleReport(q),savedBattleReport(p));assert.equal(q.gold,p.gold);assert.ok(m.map.size<=4);assert.ok(JSON.stringify(savedBattleReport(q)).length<2500)});
test('failed or silent receipt writes preserve the previous pending battle',()=>{for(const mode of ['fail','silent']){const m=new Memory(),store=new SaveStore(m,'test');store.load();const p=pending();assert.ok(store.save(p));const settled=settle(p).profile;m[mode]=true;assert.equal(store.save(settled),false);const q=new SaveStore(m,'test').load();assert.ok(q.expedition.pendingEncounter);assert.equal(savedBattleReport(q),null);assert.equal(q.gold,p.gold);assert.equal(p.expedition.army[0].trained,q.expedition.army[0].trained)}});
test('receipt validator rejects forged totals, duplicates, unsafe types and unbounded values',()=>{const p=settle().profile,report=savedBattleReport(p);for(const change of [r=>r.initial++,r=>r.survivors++,r=>r.rows.push({...r.rows[0]}),r=>r.rows[0].type=999,r=>r.rows[0].level=0,r=>r.loot.gold=-1,r=>r.loot.food=Infinity,r=>r.targetId='<img onerror=x>',r=>r.region='other',r=>r.rows[0].survivors=9999]){const q=structuredClone(report);change(q);assert.equal(validateBattleReport(q),false);const bad=structuredClone(p);bad.expedition.lastSettlement.report=q;assert.equal(validateExpedition(bad.expedition),false)}const bad=structuredClone(p);bad.expedition.lastSettlement.result='loss';assert.equal(validateExpedition(bad.expedition),false)});
test('latest receipt replaces previous one without creating an unbounded history',()=>{let p=settle().profile;p.expedition.player={x:FORTS[1].x,y:FORTS[1].y};p=beginEncounter(p,'fort','fort2').profile;const r=settle(p,'retreat');assert.ok(r.ok);assert.equal(savedBattleReport(r.profile).targetId,'fort2');assert.equal(savedBattleReport(r.profile).initial,10);assert.equal(r.profile.expedition.reports,undefined)});
test('reopened report has unit losses, current retraining estimate and no repeated award action',()=>{const p=settle().profile,html=resultMarkup(p);assert.match(html,/河西哨所/);assert.match(html,/逐兵种战损/);assert.match(html,/棍棒勇士/);assert.match(html,/出征 12 → 归队 6/);assert.match(html,/不会自动训练或扣费/);assert.match(html,/查看不会再次结算/);assert.match(briefingMarkup(p),/最近战报/);assert.doesNotMatch(html,/data-exp="claim/)});
test('report remembers its battle region after traveling elsewhere',()=>{const p=settle().profile;p.expedition.forts=FORTS.map(x=>x.id);p.expedition.currentRegion='north';assert.match(resultMarkup(p),/河西哨所/);assert.doesNotMatch(resultMarkup(p),/<h1>北境战斗胜利/)});
test('empty northern or finished army is directed to recovery before progression',()=>{const p=settle().profile;p.expedition.forts=FORTS.map(x=>x.id);p.expedition.currentRegion='north';for(const a of Object.values(p.expedition.army))a.deployed=0;assert.match(expeditionGoal(p).title,/整编/);assert.match(expeditionGoal(p).detail,/留营/);p.expedition.army={};assert.match(expeditionGoal(p).detail,/基础援助/)});
test('completed original regions direct the player toward the newly unlocked desert',()=>{const p=settle().profile;p.expedition.forts=FORTS.map(x=>x.id);p.expedition.frontierWins=8;p.expedition.north.forts=[NORTH.boss.id];for(const region of ['valley','north']){p.expedition.currentRegion=region;assert.match(expeditionGoal(p).title,/赤沙焦土开放/);assert.match(expeditionGoal(p).detail,/东北山口/)}assert.match(campaignMarkup(p),/边境挑战 8\/8/);assert.match(campaignMarkup(p),/0\/120/);assert.doesNotMatch(campaignMarkup(p),/240.*完成/)});

test('report labels the full departure roster and never quotes an unavailable level upgrade',()=>{const p=settle().profile;p.expedition.army[0].level=6;let html=resultMarkup(p);assert.match(html,/<span>出征 <b>24/);assert.match(html,/3 类出征兵种/);assert.doesNotMatch(html,/参战/);assert.match(html,/等级已达当前 6 级上限/);assert.match(html,/下一次战技 45 金/);assert.doesNotMatch(html,/下一次等级提升/);p.expedition.army[0].level=80;p.expedition.army[0].skill=10;html=resultMarkup(p);assert.match(html,/等级已达80级上限/);assert.match(html,/战技已满级/);assert.doesNotMatch(html,/下一次等级提升|下一次战技/)});
