import test from 'node:test';
import assert from 'node:assert/strict';
import { PROGRESSION_NODES, normalizeProgression, nodeStatus, learnNode, unlockedUnits, progressionEffects } from '../src/progression.js';

function buy(p,id) { const result=learnNode(p,id); assert.equal(result.ok,true,`${id}: ${result.reason}`); return result.profile; }

test('common origin, prerequisite checks, costs and immutable saves',()=>{
  const original={gold:500, branch:'none', extra:{keep:true}};
  assert.equal(nodeStatus(original,'fire').state,'locked');
  assert.deepEqual(nodeStatus(original,'fire').missing,['craft']);
  assert.equal(learnNode(original,'fire').ok,false);
  const afterCraft=buy(original,'craft');
  assert.equal(afterCraft.gold,480);
  assert.deepEqual(original,{gold:500,branch:'none',extra:{keep:true}});
  assert.equal(nodeStatus(afterCraft,'craft').state,'learned');
  assert.equal(learnNode(afterCraft,'craft').reason,'learned');
  assert.equal(learnNode(afterCraft,'no-such-node').reason,'unknown');
  assert.equal(nodeStatus({...afterCraft,gold:0},'fire').state,'unaffordable');
  assert.equal(learnNode({...afterCraft,gold:0},'fire').profile.gold,0);
});

test('technology and cultivation can both be learned; optional crossover is not a prerequisite',()=>{
  let p={gold:1000};
  for (const id of ['craft','fire','ranged','metallurgy','firearms']) p=buy(p,id);
  assert.deepEqual(unlockedUnits(p),[0,1,2,4]);
  for (const id of ['meditation','cultivation']) p=buy(p,id);
  assert.deepEqual(unlockedUnits(p),[0,1,2,3,4]);
  assert.equal(nodeStatus(p,'runes').state,'available');
  assert.deepEqual(progressionEffects(p).map(e=>e.unit).sort(),[3,4]);
  assert.ok(PROGRESSION_NODES.every(n=>Number.isInteger(n.cost)&&n.cost>=0&&Array.isArray(n.requires)));
});

test('legacy branches map to unit unlocks without charging or removing old data',()=>{
  for (const [branch,units] of [['technology',[0,1,2,4]],['cultivation',[0,1,2,3]],['fusion',[0,1,2,3,4]],['none',[0,1,2]]]) {
    const original={branch,gold:77,progression:{learned:['future-node'],other:'keep'},unknown:{x:1}};
    const before=structuredClone(original), normalized=normalizeProgression(original);
    assert.deepEqual(original,before);
    assert.equal(normalized.branch,branch);
    assert.equal(normalized.gold,77);
    assert.equal(normalized.progression.other,'keep');
    assert.ok(normalized.progression.learned.includes('future-node'));
    assert.deepEqual(unlockedUnits(normalized),units);
    assert.deepEqual(normalizeProgression(normalized),normalized);
    for (const node of PROGRESSION_NODES.filter(n=>normalized.progression.learned.includes(n.id))) {
      assert.ok(node.requires.every(id=>normalized.progression.learned.includes(id)));
    }
  }
});

test('a legacy technology save can still learn cultivation and vice versa',()=>{
  let p={branch:'technology',gold:200}; p=buy(p,'meditation'); p=buy(p,'cultivation');
  assert.deepEqual(unlockedUnits(p),[0,1,2,3,4]);
  p={branch:'cultivation',gold:200}; for(const id of ['ranged','metallurgy','firearms']) p=buy(p,id);
  assert.deepEqual(unlockedUnits(p),[0,1,2,3,4]);
});
