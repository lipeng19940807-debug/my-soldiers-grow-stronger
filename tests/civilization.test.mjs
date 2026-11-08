import {createTestSaveStore} from './helpers/save-session.mjs';
const SaveStore=await createTestSaveStore(['test']);
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Battle, fresh, reward, UNITS, unitAvailable } from '../src/game.js';
import { normalizeProfile } from '../src/profile.js';
import { CIVILIZATION_NODES, learnNode, nodeStatus, unlockedUnits } from '../src/progression.js';
import {validate} from '../src/save.js';

const expectedIds = [
  ...Array.from({ length: 20 }, (_, i) => 'P' + String(i + 1).padStart(2, '0')),
  ...Array.from({ length: 22 }, (_, i) => 'S' + String(i + 1).padStart(2, '0')),
  ...Array.from({ length: 8 }, (_, i) => 'N' + String(i + 1).padStart(2, '0')),
];

function buy(profile, id) {
  const result = learnNode(profile, id);
  assert.equal(result.ok, true, `${id}: ${result.reason}`);
  return result.profile;
}

class MemoryStorage {
  slots = new Map();
  failure = null;
  byteLimit = Infinity;

  size() {
    return [...this.slots].reduce((total, [key, value]) => total + Buffer.byteLength(key + value), 0);
  }

  getItem(key) {
    return this.slots.get(key) ?? null;
  }

  setItem(key, value) {
    const existing = this.slots.has(key) ? Buffer.byteLength(key + this.slots.get(key)) : 0;
    const nextSize = this.size() - existing + Buffer.byteLength(key + value);
    if (nextSize > this.byteLimit || (this.failure === 'quota' && key.startsWith('test.slot'))) {
      const error = new Error('quota');
      error.name = 'QuotaExceededError';
      throw error;
    }
    if (this.failure === 'head' && key === 'test.head') return;
    this.slots.set(key, String(value));
  }

  removeItem(key) {
    this.slots.delete(key);
  }
}

test('civilization catalog has the first 50 design IDs in order and every node can be reached', () => {
  assert.deepEqual(CIVILIZATION_NODES.map((node) => node.id), expectedIds);
  assert.equal(nodeStatus(fresh(), 'P01').state, 'learned');
  assert.equal(nodeStatus(fresh(), 'N09').state, 'unknown');

  const seen = new Set();
  let profile = { ...fresh(), gold: 10000, materials: 10000 };
  for (const node of CIVILIZATION_NODES) {
    for (const group of node.requires) {
      assert.ok(group.length && group.every((id) => seen.has(id)), `Bad prerequisite for ${node.id}`);
    }
    if (node.id !== 'P01') profile = buy(profile, node.id);
    seen.add(node.id);
  }
  assert.deepEqual(profile.progression.learned, expectedIds);
  assert.equal(profile.gold, 10000 - CIVILIZATION_NODES.reduce((sum, node) => sum + node.cost, 0));
  assert.equal(profile.materials, 10000 - CIVILIZATION_NODES.reduce((sum, node) => sum + node.materialCost, 0));
  assert.deepEqual(unlockedUnits(profile), [0, 1, 2, 8, 9, 10, 11, 12, 13]);
});

test('research accepts any member of an alternative group and requires all separate groups', () => {
  const profile = { ...fresh(), gold: 1000, materials: 100 };
  assert.deepEqual(nodeStatus(profile, 'S01').missingGroups, [['P04', 'P08', 'P14']]);
  for (const route of [['P02', 'P03', 'P04'], ['P05', 'P06', 'P07', 'P08'], ['P11', 'P13', 'P14']]) {
    const ready = route.reduce((p, id) => buy(p, id), profile);
    assert.equal(nodeStatus(ready, 'S01').state, 'available');
    assert.equal(nodeStatus(buy(ready, 'S01'), 'S02').state, 'available');
  }

  const onlySpeed = ['P09', 'P10'].reduce((p, id) => buy(p, id), profile);
  assert.deepEqual(nodeStatus(onlySpeed, 'P20').missingGroups, [['P16']]);
  const both = ['P15', 'P16'].reduce((p, id) => buy(p, id), onlySpeed);
  assert.equal(nodeStatus(both, 'P20').state, 'available');
});

test('a dual-currency purchase debits once and rejects insufficient funds without changing the profile', () => {
  const prerequisites = ['P02', 'P03'].reduce((p, id) => buy(p, id), fresh());
  for (const balances of [{ gold: 34, materials: 6 }, { gold: 35, materials: 5 }]) {
    const profile = { ...prerequisites, ...balances };
    const before = structuredClone(profile);
    assert.equal(learnNode(profile, 'P04').reason, 'unaffordable');
    assert.deepEqual(profile, before);
  }
  const exact = { ...prerequisites, gold: 35, materials: 6 };
  const before = structuredClone(exact);
  const purchased = buy(exact, 'P04');
  assert.deepEqual(exact, before);
  assert.equal(purchased.gold, 0);
  assert.equal(purchased.materials, 0);
  assert.equal(learnNode(purchased, 'P04').reason, 'learned');
});

test('the frozen portrait save retains resources and campaign progress after upgrade and reload', () => {
  const raw = readFileSync(new URL('./modern-test-save.json', import.meta.url));
  assert.equal(createHash('sha256').update(raw).digest('hex'),
    '58d87a3a121f37509672efd5b017ac94227d6c9ebe82e9b1e243341ae19bb07a');
  const old = JSON.parse(raw);
  assert.equal(validate(old), true);

  const storage = new MemoryStorage();
  storage.setItem('test.head', '0');
  storage.setItem('test.slot0', raw);
  const store = new SaveStore(storage, 'test');
  const profile = normalizeProfile(store.load());
  assert.equal(profile.materials, 0);
  assert.equal(profile.spirit, 0);
  assert.equal(nodeStatus(profile, 'P01').state, 'learned');
  assert.deepEqual(profile.loadout, [0, 1, 2]);
  assert.equal(store.save(profile), true);
  const loaded = new SaveStore(storage, 'test').load();
  for (const field of ['schema', 'gold', 'xp', 'cleared', 'wins', 'tech', 'items', 'lastBattle']) {
    assert.deepEqual(loaded[field], old[field], field);
  }
  assert.deepEqual(loaded.upgrades.slice(0, old.upgrades.length), old.upgrades);
  assert.equal(storage.getItem('test.slot0'), raw.toString());

  const legacyResearch = normalizeProfile({ ...old, branch: 'technology', loadout: [0, 4, 7] });
  assert.deepEqual(legacyResearch.loadout, [0, 4, 7]);
  assert.ok(unitAvailable(legacyResearch, 4));
  assert.ok(unitAvailable(legacyResearch, 7));
  assert.equal(legacyResearch.gold, old.gold);
});

test('30 save and reload cycles preserve research, currencies and the three-slot bound', () => {
  const storage = new MemoryStorage();
  const store = new SaveStore(storage, 'test');
  store.load();
  let profile = { ...fresh(), gold: 10000, materials: 10000, spirit: 6 };

  for (const id of expectedIds.slice(1, 31)) {
    profile = buy(profile, id);
    assert.equal(store.save(profile), true, id);
    assert.deepEqual(new SaveStore(storage, 'test').load(), profile, id);
  }
  assert.equal(storage.slots.size, 4);
  assert.equal(profile.revision, 30);
  assert.equal(profile.progression.learned.length, 31);
});

test('a fully researched campaign keeps rotating three slots under a tight quota', () => {
  const storage = new MemoryStorage();
  const store = new SaveStore(storage, 'test');
  const profile = {
    ...store.load(),
    revision: 100,
    gold: 1200,
    materials: 420,
    spirit: 75,
    cleared: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    wins: Array(10).fill(25),
    loadout: [8, 9, 13],
    progression: { learned: expectedIds },
  };
  for (let i = 0; i < 3; i++) assert.equal(store.save(profile), true);
  storage.byteLimit = storage.size() + 32;
  for (let i = 0; i < 30; i++) {
    profile.gold++;
    assert.equal(store.save(profile), true, i);
    assert.deepEqual(new SaveStore(storage, 'test').load(), profile, i);
  }
  assert.equal(storage.slots.size, 4);

  storage.byteLimit = storage.size();
  const next = { ...profile, gold: profile.gold + 1 };
  assert.equal(store.save(next), false);
  assert.match(store.status, /配额不足/);
  assert.deepEqual(new SaveStore(storage, 'test').load(), profile);
});

test('research commit failures preserve the last successful currencies and node list', () => {
  for (const failure of ['quota', 'head']) {
    const storage = new MemoryStorage();
    const store = new SaveStore(storage, 'test');
    store.load();
    const previous = ['P02', 'P03'].reduce((p, id) => buy(p, id), { ...fresh(), materials: 6 });
    assert.equal(store.save(previous), true);
    const next = buy(previous, 'P04');
    storage.failure = failure;
    assert.equal(store.save(next), false, failure);
    assert.deepEqual(new SaveStore(storage, 'test').load(), previous);
    assert.equal(nodeStatus(previous, 'P04').state, 'available');
    storage.failure = null;
    assert.equal(store.save(next), true);
    assert.deepEqual(new SaveStore(storage, 'test').load(), next);
  }
});

test('a first research purchase with a rejected head write does not reappear on reload', () => {
  const storage = new MemoryStorage();
  const store = new SaveStore(storage, 'test');
  const previous = store.load();
  const candidate = buy(previous, 'P02');
  storage.failure = 'head';
  assert.equal(store.save(candidate), false);
  const reader = new SaveStore(storage, 'test');
  const loaded = reader.load();
  assert.equal(loaded.gold, previous.gold);
  assert.equal(nodeStatus(loaded, 'P02').state, 'available');
  assert.equal(reader.blocked, false);
  storage.failure = null;
  const retry = buy(loaded, 'P02');
  assert.equal(reader.save(retry), true);
  assert.deepEqual(new SaveStore(storage, 'test').load(), retry);
});

test('rejected head writes do not replace the recovered checkpoint after pointer damage', () => {
  const storage = new MemoryStorage();
  const writer = new SaveStore(storage, 'test');
  const original = writer.load();
  assert.equal(writer.save(original), true);
  const committed = buy(original, 'P02');
  assert.equal(writer.save(committed), true);
  storage.setItem('test.head', 'broken');

  const store = new SaveStore(storage, 'test');
  const recovered = store.load();
  assert.deepEqual(recovered, committed);
  assert.match(store.status, /备份恢复/);
  storage.failure = 'head';
  assert.equal(store.save(buy(recovered, 'P03')), false);
  assert.deepEqual(new SaveStore(storage, 'test').load(), committed);
});

test('all six civilization units unlock by research and can enter the active battle', () => {
  const base = fresh();
  for (const [index, id] of ['S02', 'S05', 'S06', 'S08', 'S10', 'N06'].entries()) {
    const type = index + 8;
    assert.equal(unitAvailable(base, type), false, id);
    assert.equal(new Battle(1, base).initial(type, 200), false, id);
    const profile = normalizeProfile({ ...base, loadout: [0, type], progression: { learned: [id] } });
    assert.equal(unitAvailable(profile, type), true, id);
    assert.deepEqual(profile.loadout, [0, type]);
    const battle = new Battle(1, profile);
    assert.equal(battle.initial(type, 200), true, id);
    assert.equal(battle.units.at(-1).type, type);
  }
});

test('early research changes actual friendly combat stats while enemy stats stay the same', () => {
  const original = new Battle(1, fresh());
  const upgraded = new Battle(1, {
    ...fresh(),
    progression: { learned: ['P02', 'P03', 'P09', 'P13', 'P15'] },
  });
  for (const battle of [original, upgraded]) {
    assert.ok(battle.initial(0, 170));
    assert.ok(battle.initial(1, 230));
    assert.ok(battle.spawn(0, 1, 200, true));
  }
  const [club, stone, enemy] = upgraded.units;
  assert.equal(club.atk, UNITS[0].atk * 1.09);
  assert.equal(club.maxHp, UNITS[0].hp * 1.04);
  assert.equal(club.stats.speed, UNITS[0].speed * 1.04);
  assert.equal(stone.stats.range, UNITS[1].range * 1.04);
  assert.equal(enemy.atk, original.units[2].atk);
  assert.deepEqual(enemy.stats, original.units[2].stats);
});

test('victories fund research on repeats and the gathering nodes add actual rewards', () => {
  const profile = {
    ...fresh(),
    progression: { learned: ['P18', 'S22'] },
  };
  function settle(id, result) {
    const battle = new Battle(1, profile, id);
    battle.result = result;
    const settled = reward(profile, battle);
    assert.equal(reward(profile, battle), null);
    return settled;
  }
  const first = settle('civilization-first', 'win');
  const repeat = settle('civilization-repeat', 'win');
  const loss = settle('civilization-loss', 'loss');
  assert.equal(first.materials, 29);
  assert.equal(repeat.materials, 12);
  assert.ok(repeat.spirit > 0);
  assert.equal(loss.materials, 0);
  assert.equal(loss.spirit, 0);
  assert.equal(profile.materials, first.materials + repeat.materials);
  assert.equal(profile.spirit, first.spirit + repeat.spirit);
});

test('a fresh campaign can win its first battle and advance to the Old Stone Age', () => {
  let profile = ['P02', 'P03'].reduce((p, id) => buy(p, id), normalizeProfile(fresh()));
  const battle = new Battle(1, profile, 'civilization-first-play', { seed: 20 });
  battle.prepareEnemies();
  for (const [type, y] of [[0, 100], [1, 185], [2, 265]]) {
    assert.ok(battle.initial(type, y));
    battle.units.at(-1).x = 270;
  }
  for (let frame = 0; frame < 10800 && !battle.result; frame++) {
    const y = [80, 140, 200, 260, 320][Math.floor(frame / 240) % 5];
    for (const type of [2, 1, 0]) battle.spawn(type, 0, y);
    battle.step(1 / 60);
  }
  assert.equal(battle.result, 'win');
  assert.equal(reward(profile, battle).materials, 24);
  profile = buy(buy(profile, 'P04'), 'S01');
  assert.equal(nodeStatus(profile, 'S01').state, 'learned');
  assert.equal(profile.materials, 0);
  assert.deepEqual(profile.cleared, [1]);
});
