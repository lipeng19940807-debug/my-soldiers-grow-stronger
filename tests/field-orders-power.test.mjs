import test from 'node:test';
import assert from 'node:assert/strict';
import { FieldBattle } from '../src/field-battle.js';
import { battlefieldSiteLayout, enforceFieldBounds, fieldSegmentAllowed, moveFieldUnit, WIDE_FIELD } from '../src/field-geometry.js';
import { assignEnemyLanes, enemyLaneIntel, estimateFormationPower, liveBattlePower, pickOrderPreset } from '../src/field-power.js';
import { drawField } from '../src/expedition-battle-art.js';
import { createFieldCamera } from '../src/field-camera.js';
import { battleMarkup } from '../src/expedition-battle-ui.js';

function makeEastCampBattle(player = [{ type: 2, count: 56 }, { type: 0, count: 44 }, { type: 1, count: 38 }], enemy = [{ type: 2, count: 55 }, { type: 0, count: 70 }, { type: 1, count: 50 }]) {
  const b = new FieldBattle({
    ...WIDE_FIELD,
    player,
    enemy,
    playerCap: 600,
    enemyCap: 600,
    terrain: 'forest',
    site: 'east-camp',
    scenicField: true,
    seed: 2026,
  });
  b.arrangeEnemySquads();
  return b;
}

test('pre-battle and live combat power share exact formula; swaps/splits preserve total power', () => {
  const b = makeEastCampBattle();
  const seedBefore = b.seed;
  const slotsA = [null, null, { type: 2, count: 56 }, { type: 1, count: 38 }, null, null, null, { type: 0, count: 44 }, null];
  const slotsB = [{ type: 1, count: 20 }, { type: 1, count: 18 }, { type: 2, count: 56 }, null, null, null, { type: 0, count: 44 }, null, null];
  const slotsLess = [null, null, { type: 2, count: 40 }, { type: 1, count: 38 }, null, null, null, { type: 0, count: 44 }, null];

  const estA = estimateFormationPower(b, slotsA);
  const estB = estimateFormationPower(b, slotsB);
  const estLess = estimateFormationPower(b, slotsLess);
  assert.equal(b.seed, seedBefore, 'power estimation must never consume battle.random()');
  assert.equal(estA.player.count, 138);
  assert.equal(estA.enemy.count, 175);
  assert.equal(estA.player.power, estB.player.power, 'swapping or splitting same unit keeps power identical');
  assert.ok(estLess.player.power < estA.player.power, 'reducing deployed troops lowers estimated power');

  assert.equal(b.deployFormation(slotsA), true);
  b.start();
  const frame0 = liveBattlePower(b);
  assert.equal(frame0.player.power, estA.player.power, 'battle frame 0 matches pre-battle estimate');
  assert.equal(frame0.enemy.power, estA.enemy.power);
  assert.equal(frame0.player.ratio, 1);

  const sample = b.units.find(u => !u.side);
  sample.hp = sample.maxHp * 0.5;
  const wounded = liveBattlePower(b);
  assert.ok(wounded.player.power < frame0.player.power);

  sample.hp = sample.maxHp;
  const healed = liveBattlePower(b);
  assert.equal(healed.player.power, frame0.player.power);
});

test('east-camp rock ridges block direct crossing and moveFieldUnit detours cleanly around them', () => {
  const b = makeEastCampBattle([{ type: 0, count: 1 }], [{ type: 0, count: 1 }]);
  const layout = battlefieldSiteLayout(b);
  assert.equal(layout.obstacles.length, 2);
  assert.deepEqual(layout.lanes.map(l => l.name), ['驿道口', '南侧山脚']);

  const ridge = layout.obstacles[0];
  assert.equal(fieldSegmentAllowed(b, { x: ridge.x - ridge.rx - 40, y: ridge.y }, { x: ridge.x + ridge.rx + 40, y: ridge.y }), false);
  const pushed = enforceFieldBounds(b, { x: ridge.x, y: ridge.y });
  const norm = ((pushed.x - ridge.x) / ridge.rx) ** 2 + ((pushed.y - ridge.y) / ridge.ry) ** 2;
  assert.ok(norm >= 1, 'unit pushed outside rock ridge');

  const unit = { x: ridge.x - ridge.rx - 50, y: ridge.y, walking: false };
  const goal = { x: ridge.x + ridge.rx + 50, y: ridge.y };
  for (let i = 0; i < 600; i++) {
    moveFieldUnit(b, unit, goal, 0.1, 80, 10);
    const d2 = ((unit.x - ridge.x) / ridge.rx) ** 2 + ((unit.y - ridge.y) / ridge.ry) ** 2;
    assert.ok(d2 >= 0.99, 'unit must never enter rock ridge during detour');
    if (Math.hypot(unit.x - goal.x, unit.y - goal.y) <= 15) break;
  }
  assert.ok(Math.hypot(unit.x - goal.x, unit.y - goal.y) <= 20, 'unit arrives at goal via ridge detour');
});

test('enemy lane intel totals always equal deployed enemy count and match assigned lanes', () => {
  const b = makeEastCampBattle();
  const assigned = assignEnemyLanes(b);
  const intel = enemyLaneIntel(b);
  assert.equal(intel.total, 175);
  assert.equal(assigned.total, 175);
  assert.equal(intel.lanes.reduce((s, l) => s + l.count, 0) + intel.unknownCount, 175);
  assert.ok(intel.lanes.some(l => l.count > 0));
});

test('hold, intercept, and escort squad orders visibly steer units and fall back cleanly when VIP falls', () => {
  const bHold = makeEastCampBattle([{ type: 2, count: 10 }, { type: 0, count: 10 }], [{ type: 0, count: 10 }]);
  const holdPos = battlefieldSiteLayout(bHold).holdPoints[0];
  const slots = Array(9).fill(null);
  slots[2] = { type: 2, count: 10, order: { kind: 'hold', x: holdPos.x, y: holdPos.y, label: holdPos.name } };
  slots[7] = { type: 0, count: 10, order: { kind: 'escort', targetSlot: 2, label: '木盾卫' } };

  // Place enemies far away to verify hold stops at post rather than chasing across the whole map.
  for (const e of bHold.units.filter(u => u.side === 1)) { e.x = bHold.width - 260; e.y = bHold.height * 0.82; e.speed = 0; }
  assert.equal(bHold.deployFormation(slots), true);
  bHold.start();
  for (let i = 0; i < 240; i++) bHold.step(0.1);

  const holders = bHold.units.filter(u => !u.side && u.squad === 2);
  const escorts = bHold.units.filter(u => !u.side && u.squad === 7);
  const avgHoldX = holders.reduce((s, u) => s + u.x, 0) / holders.length;
  const avgEscortX = escorts.reduce((s, u) => s + u.x, 0) / escorts.length;
  assert.ok(Math.abs(avgHoldX - holdPos.x) < 160, 'hold squad settles near hold post');
  assert.ok(Math.abs(avgEscortX - avgHoldX) < 150, 'escort squad stays with guarded squad');
  assert.ok(holders.some(u => u.orderState === '守线'));

  // Eliminate guarded squad -> escort automatically reverts to free combat.
  for (const u of holders) u.hp = 0;
  bHold.step(0.1);
  bHold.updateTargets();
  assert.equal(bHold.squadOrders.has(7), false, 'escort falls back to free once target squad is gone');

  // Verify intercept preset cycles through lanes.
  const firstPreset = pickOrderPreset(bHold, slots, 2, 'intercept');
  assert.equal(firstPreset.kind, 'intercept');
  slots[2].order = firstPreset;
  const secondPreset = pickOrderPreset(bHold, slots, 2, 'intercept');
  assert.notEqual(secondPreset.laneId, firstPreset.laneId);
});

test('east-camp markup and preview/combat rendering work cleanly with orders and power panel', () => {
  const b = makeEastCampBattle();
  const slots = Array(9).fill(null);
  slots[2] = { type: 2, count: 56, order: pickOrderPreset(b, slots, 2, 'hold') };
  slots[7] = { type: 0, count: 44, order: pickOrderPreset(b, slots, 7, 'intercept') };
  slots[3] = { type: 1, count: 38 };
  const formation = { slots, type: 2, edit: 2, move: false, cover: false };

  const html = battleMarkup({ battle: b, mode: 'deploy', formation, encounter: { name: '东路军寨', targetId: 'north-watch', difficulty: 14, region: 'north', enemyCount: 175 } });
  assert.ok(html.includes('我军战力'));
  assert.ok(html.includes('敌军战力'));
  assert.ok(html.includes('首发预估'));
  assert.ok(html.includes('order-hold'));
  assert.ok(html.includes('order-intercept'));
  assert.ok(html.includes('order-escort'));

  const prevImage = globalThis.Image, prevDoc = globalThis.document;
  const mkCtx = () => new Proxy({
    globalAlpha: 1, lineWidth: 1, fillStyle: '', strokeStyle: '', font: '', textAlign: 'left', textBaseline: 'alphabetic',
    shadowColor: '', shadowOffsetY: 0, shadowBlur: 0, measureText: t => ({ width: String(t).length * 7 }),
  }, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => (o[k] = v, true) });
  globalThis.Image = class { constructor() { this.complete = false; this.naturalWidth = 0; } };
  globalThis.document = { createElement: () => ({ width: 40, height: 48, getContext: mkCtx }) };
  try {
    const canvas = { clientWidth: 1024, clientHeight: 576, width: 0, height: 0, getContext: mkCtx };
    const cam = createFieldCamera(b, 1.6);
    drawField(canvas, b, cam, formation);
    b.deployFormation(slots);
    b.start();
    b.step(0.1);
    drawField(canvas, b, cam, null);
  } finally {
    if (prevImage === undefined) delete globalThis.Image; else globalThis.Image = prevImage;
    if (prevDoc === undefined) delete globalThis.document; else globalThis.document = prevDoc;
  }
});
