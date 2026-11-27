import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NORTH, defaultNorth, validateNorth, northWalkable, northLineOfSight, northPath,
  northStep, northTarget, northEntities, northComplete, northRepairOutpost,
  connectedOutposts, nearestNorthCamp, northAtSupply, northSetRetreat,
  northRetreatPoint, northLevelCap
} from '../src/region-north.js';
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const quiet = () => { const s = defaultNorth(); for (const p of s.patrols) p.alive = false; return s; };
const point = p => ({x: p.x, y: p.y});
const travel = (initial, target, dt = 1 / 30, max = 5000) => {
  let state = initial;
  for (let i = 0; i < max && distance(state.player, target) > .1; i++) {
    const before = point(state.player), r = northStep(state, dt, {active: true, target, deployed: 0});
    state = r.state;
    assert.ok(northWalkable(state.player), `invalid player ${JSON.stringify(state.player)}`);
    assert.ok(northLineOfSight(before, state.player), 'movement must not tunnel through an obstacle');
    assert.equal(r.encounter, null);
  }
  assert.ok(distance(state.player, target) <= .1, `failed to reach ${JSON.stringify(target)} from ${JSON.stringify(state.player)}`);
  assert.ok(validateNorth(state));
  return state;
};

test('north defaults are valid, independent, and contain no army/resources/day counter', () => {
  const a = defaultNorth(), b = defaultNorth();
  assert.ok(validateNorth(a)); assert.deepEqual(a, b);
  assert.equal(NORTH.width, 1800); assert.equal(NORTH.height, 1100);
  a.explored.push(100); a.patrols[0].alive = false;
  assert.notDeepEqual(a, b); assert.equal(b.patrols[0].alive, true);
  for (const key of ['gold', 'food', 'materials', 'spirit', 'army', 'production', 'day', 'dayProgress', 'pendingEncounter']) assert.equal(key in b, false);
  assert.ok(Object.isFrozen(NORTH)); assert.ok(Object.isFrozen(NORTH.outposts[0].repairCost));
});

test('north validation rejects future versions, impassable positions, duplicate and fabricated progress', () => {
  const mutations = [
    s => s.version++, s => s.player = {x: 870, y: 500}, s => s.player.x = Infinity,
    s => s.explored = [198], s => s.explored = [1, 1], s => s.forts = ['fort1'],
    s => s.forts = ['north-pass', 'north-pass'], s => s.outposts = ['north-pass'],
    s => s.events = ['invented'], s => s.patrols.pop(), s => s.patrols[0] = null,
    s => s.patrols[1].id = s.patrols[0].id, s => s.patrols[0].routeIndex = 500,
    s => s.patrols[0].mode = 'teleport', s => s.patrols[0].lostSeconds = -1,
    s => s.elapsed = NaN, s => s.elapsed = -1, s => s.retreatId = NORTH.outposts[0].id,
    s => s.forts = ['north-pass']
  ];
  for (const mutate of mutations) { const s = defaultNorth(); mutate(s); assert.equal(validateNorth(s), false); }
  for (const s of [undefined, null, {}, [], 3]) assert.equal(validateNorth(s), false);
});

test('all landmarks and patrol route nodes are reachable through the shared navigation graph', () => {
  for (const target of [NORTH.exit, ...NORTH.outposts, ...NORTH.forts, NORTH.boss, ...NORTH.events, ...NORTH.patrolOrigins.flatMap(p => p.route)]) {
    const path = northPath(NORTH.camp, target);
    assert.ok(path.length >= 2, `unreachable ${target.id ?? JSON.stringify(target)}`);
    assert.deepEqual(path[0], point(NORTH.camp)); assert.deepEqual(path.at(-1), point(target));
    for (let i = 1; i < path.length; i++) assert.ok(northLineOfSight(path[i - 1], path[i]));
  }
  assert.deepEqual(northPath(NORTH.camp, {x: 870, y: 500}), []);
  assert.deepEqual(northPath({x: Infinity, y: 5}, NORTH.camp), []);
});

test('drawn road segments agree with collision geometry and form two crossings plus links', () => {
  assert.equal(NORTH.bridges.length, 2); assert.ok(NORTH.roads.length >= 4);
  for (const road of NORTH.roads) for (let i = 1; i < road.points.length; i++) {
    assert.ok(northLineOfSight(road.points[i - 1], road.points[i]), `${road.id} segment ${i} crosses blocked ground`);
  }
});

test('fixed-step movement completes both whole routes and returns without wall crossings', () => {
  for (const road of NORTH.roads.slice(0, 2)) {
    let state = quiet();
    for (const target of road.points) state = travel(state, target);
    assert.ok(distance(state.player, NORTH.boss) < 1);
    for (const target of [...road.points].reverse()) state = travel(state, target);
    assert.deepEqual(state.player, point(NORTH.camp));
    assert.ok(state.explored.length > 30);
  }
});

test('click navigation detours around the river and every rock at 60Hz in both directions', () => {
  const targets = [
    [{x: 760, y: 550}, {x: 1010, y: 550}],
    [{x: 410, y: 560}, {x: 710, y: 560}],
    [{x: 1250, y: 350}, {x: 1250, y: 610}],
    [{x: 1140, y: 180}, {x: 1370, y: 180}],
    [{x: 1150, y: 970}, {x: 1380, y: 970}]
  ];
  for (const [from, target] of targets) {
    let state = quiet(); state.player = from;
    state = travel(state, target, 1 / 60);
    state = travel(state, from, 1 / 60);
    assert.ok(distance(state.player, from) < .1);
  }
});

test('manual motion cannot tunnel through narrow banks or rocks even with giant dt', () => {
  for (const [from, vector] of [[{x: 800, y: 500}, {x: 1, y: 0}], [{x: 440, y: 560}, {x: 1, y: 0}]]) {
    let state = quiet(); state.player = point(from);
    for (let i = 0; i < 30; i++) {
      const previous = point(state.player); state = northStep(state, 999, {active: true, vector}).state;
      assert.ok(northLineOfSight(previous, state.player));
    }
    assert.ok(state.player.x < from.x + 37.5); assert.equal(state.elapsed, 7.5);
  }
});

test('simulation is pure, inactive/invalid dt does nothing, and delta is capped', () => {
  const state = defaultNorth(), original = structuredClone(state);
  for (const [dt, active] of [[0, true], [-1, true], [NaN, true], [Infinity, true], [1, false]]) {
    const r = northStep(state, dt, {active, vector: {x: 1, y: 0}});
    assert.deepEqual(r.state, original); assert.equal(r.encounter, null);
  }
  const r = northStep(state, 100, {active: true, vector: {x: 1, y: 0}});
  assert.equal(r.state.elapsed, .25); assert.equal(r.state.player.x - state.player.x, NORTH.speed * .25);
  assert.deepEqual(state, original); assert.ok(validateNorth(r.state));
});

test('fog is monotonic and its indices follow region dimensions', () => {
  let state = quiet(); const old = [...state.explored];
  state = travel(state, NORTH.events[0]);
  assert.ok(old.every(i => state.explored.includes(i)));
  assert.ok(state.explored.every(i => Number.isInteger(i) && i >= 0 && i < 198));
  const entities = northEntities(defaultNorth());
  assert.equal(entities.find(p => p.id === NORTH.camp.id).visible, true);
  assert.equal(entities.find(p => p.id === NORTH.boss.id).visible, false);
});

test('occupied but disconnected outposts do not offer supply or retreat', () => {
  let state = defaultNorth(); state.player = point(NORTH.outposts[1]);
  assert.equal(northAtSupply(state), false);
  state = northComplete(state, 'fort', NORTH.outposts[1].id);
  assert.deepEqual(connectedOutposts(state), []); assert.equal(northAtSupply(state), false);
  assert.equal(northSetRetreat(state, NORTH.outposts[1].id).ok, false);
  state = northComplete(state, 'fort', NORTH.outposts[0].id);
  assert.deepEqual(connectedOutposts(state).map(p => p.id), NORTH.outposts.slice(0, 2).map(p => p.id));
  assert.equal(northAtSupply(state), true); assert.equal(nearestNorthCamp(state).id, NORTH.outposts[1].id);
  const set = northSetRetreat(state, NORTH.outposts[1].id);
  assert.ok(set.ok); assert.ok(validateNorth(set.state)); assert.equal(northRetreatPoint(set.state).id, NORTH.outposts[1].id);
  assert.equal(state.retreatId, NORTH.camp.id);
});

test('both permanent gate choices can connect the ridge without forcing one route', () => {
  const ridge = NORTH.outposts[2].id;
  let direct = northComplete(defaultNorth(), 'fort', ridge);
  assert.equal(connectedOutposts(direct).length, 0);
  direct = northComplete(direct, 'fort', 'north-pass');
  assert.deepEqual(connectedOutposts(direct).map(p => p.id), [ridge]);
  let side = defaultNorth();
  for (const id of [...NORTH.outposts.map(p => p.id), 'north-watch']) side = northComplete(side, 'fort', id);
  assert.equal(connectedOutposts(side).length, 3); assert.ok(validateNorth(side));
  assert.equal(northEntities(side).find(p => p.id === ridge).connected, true);
});

test('repair exposes exact cost at any distance, mutates no resources, and is once only', () => {
  const state = defaultNorth(), id = NORTH.outposts[0].id, before = structuredClone(state);
  const away = northRepairOutpost(state, id);
  assert.equal(away.ok, false); assert.deepEqual(away.cost, NORTH.outposts[0].repairCost);
  state.player = point(NORTH.outposts[0]); const at = structuredClone(state), repair = northRepairOutpost(state, id);
  assert.ok(repair.ok); assert.deepEqual(state, at); assert.deepEqual(repair.state.outposts, [id]);
  assert.deepEqual(repair.cost, {gold: 120, materials: 20}); assert.equal('gold' in repair.state, false);
  assert.equal(northRepairOutpost(repair.state, id).ok, false); assert.ok(validateNorth(repair.state));
  assert.equal(northEntities(state).find(p => p.id === id).repairCost.gold, repair.cost.gold);
  assert.equal(northRepairOutpost(before, 'fake').ok, false);
});

test('fort kind resolves outpost defenders, while world entities remain outposts', () => {
  const state = defaultNorth();
  for (const outpost of NORTH.outposts) {
    const target = northTarget(state, 'fort', outpost.id);
    assert.equal(target.kind, 'fort'); assert.equal(target.id, outpost.id);
    assert.equal(northEntities(state).find(p => p.id === outpost.id).kind, 'outpost');
    const won = northComplete(state, 'fort', outpost.id);
    assert.ok(won.outposts.includes(outpost.id)); assert.equal(won.forts.includes(outpost.id), false);
    assert.deepEqual(northComplete(won, 'fort', outpost.id), won);
  }
});

test('target configs are stable, cloned, finite and cover every settlement resource', () => {
  const state = defaultNorth();
  for (const [kind, targets] of [['fort', [...NORTH.outposts, ...NORTH.forts, NORTH.boss]], ['event', NORTH.events], ['patrol', NORTH.patrolOrigins]]) {
    for (const p of targets) {
      const t = northTarget(state, kind, p.id);
      assert.equal(t.id, p.id); assert.equal(t.kind, kind); assert.equal(t.regionId, 'north'); assert.equal(t.configVersion, NORTH.configVersion);
      assert.ok(Number.isInteger(t.enemyCount)); assert.ok(Number.isInteger(t.difficulty)); assert.ok(['plain', 'forest', 'bridge'].includes(t.terrain));
      for (const key of ['gold', 'food', 'xp', 'materials', 'spirit']) assert.ok(Number.isSafeInteger(t.loot[key]) && t.loot[key] >= 0);
      t.loot.gold = -1; assert.ok(northTarget(state, kind, p.id).loot.gold >= 0);
    }
  }
  assert.equal(northTarget(state, 'unknown', 'north-pass'), null);
  assert.equal(northTarget(state, 'patrol', 'fake'), null);
});

test('side fort victories visibly reduce boss force and permanently disable only matching origins', () => {
  const initial = defaultNorth(), base = northTarget(initial, 'fort', NORTH.boss.id);
  let state = northComplete(initial, 'fort', 'north-pass');
  assert.equal(northTarget(state, 'fort', NORTH.boss.id).enemyCount, base.enemyCount - 60);
  assert.equal(state.patrols.find(p => p.id === 'north-patrol-pass').alive, false);
  assert.equal(state.patrols.find(p => p.id === 'north-patrol-watch').alive, true);
  state = northComplete(state, 'fort', 'north-watch');
  assert.equal(northTarget(state, 'fort', NORTH.boss.id).enemyCount, NORTH.boss.enemyCount - 2 * NORTH.boss.flankReduction);
  assert.equal(northLevelCap(state), 25);
  state = northComplete(state, 'fort', NORTH.boss.id);
  assert.equal(northLevelCap(state), 30); assert.ok(state.patrols.every(p => !p.alive));
  for (let i = 0; i < 300; i++) state = northStep(state, .25, {active: true}).state;
  assert.ok(state.patrols.every(p => !p.alive)); assert.ok(validateNorth(state));
  assert.equal(initial.forts.length, 0); assert.ok(initial.patrols.every(p => p.alive));
});

test('patrol discovers, pursues, and returns along walkable ground at a fixed timestep', () => {
  let state = quiet(); const p = state.patrols[0]; p.alive = true;
  state.player = {x: 780, y: 365};
  state = northStep(state, 1 / 60, {active: true, deployed: 0}).state;
  assert.equal(state.patrols[0].mode, 'chase'); assert.ok(state.patrols[0].x > p.x);
  for (let i = 0; i < 100; i++) {
    const before = point(state.patrols[0]); state = northStep(state, 1 / 60, {active: true, target: {x: 1070, y: 365}, deployed: 0}).state;
    assert.ok(northLineOfSight(before, state.patrols[0]));
  }
  assert.ok(state.patrols[0].x > 815, 'patrol must actually cross the same bridge used by player');
  state.player = point(NORTH.camp);
  state = northStep(state, 1 / 60, {active: true, deployed: 0}).state;
  assert.equal(state.patrols[0].mode, 'return');
  let reached = false;
  for (let i = 0; i < 1000; i++) {
    const before = point(state.patrols[0]); state = northStep(state, 1 / 60, {active: true, deployed: 0}).state;
    assert.ok(northLineOfSight(before, state.patrols[0]));
    if (state.patrols[0].mode === 'patrol') { reached = true; break; }
  }
  assert.ok(reached); assert.ok(distance(state.patrols[0], NORTH.patrolOrigins[0]) < 1); assert.ok(validateNorth(state));
});

test('patrol never discovers or captures across a river wall', () => {
  let state = quiet(); state.player = {x: 950, y: 550};
  Object.assign(state.patrols[0], {alive: true, x: 800, y: 550});
  assert.equal(northLineOfSight(state.player, state.patrols[0]), false);
  for (let i = 0; i < 10; i++) {
    const before = point(state.patrols[0]), r = northStep(state, 1 / 60, {active: true, deployed: 20}); state = r.state;
    assert.equal(state.patrols[0].mode, 'patrol'); assert.equal(r.encounter, null);
    assert.ok(northLineOfSight(before, state.patrols[0]));
  }
});

test('lost sight and leash both cause explicit return instead of endless pursuit', () => {
  for (const scenario of ['lost', 'leash']) {
    let state = quiet(); state.player = scenario === 'lost' ? {x: 950, y: 550} : {x: 1410, y: 350};
    Object.assign(state.patrols[0], {alive: true, x: scenario === 'lost' ? 800 : 1400, y: scenario === 'lost' ? 550 : 365, mode: 'chase'});
    const steps = scenario === 'lost' ? 10 : 1;
    for (let i = 0; i < steps; i++) state = northStep(state, .25, {active: true, deployed: 0}).state;
    assert.equal(state.patrols[0].mode, 'return', scenario); assert.ok(validateNorth(state));
  }
});

test('entrance and connected supply safe zones prevent immediate ambush and release pursuit', () => {
  for (const target of [NORTH.camp, NORTH.outposts[0]]) {
    let state = quiet();
    if (target.kind === 'outpost') state = northComplete(state, 'fort', target.id);
    state.player = point(target); Object.assign(state.patrols[0], {alive: true, x: target.x + 20, y: target.y, mode: 'chase'});
    const r = northStep(state, 1 / 60, {active: true, deployed: 100});
    assert.equal(r.encounter, null); assert.equal(r.state.patrols[0].mode, 'return');
    assert.equal(northAtSupply(r.state), true); assert.ok(validateNorth(r.state));
  }
});

test('encounter output is a target only and zero deployed troops never begin a patrol fight', () => {
  const state = quiet(); state.player = {x: 730, y: 365}; state.patrols[0].alive = true;
  const before = structuredClone(state), r = northStep(state, 1 / 60, {active: true, deployed: 18});
  assert.equal(r.encounter.id, 'north-patrol-pass'); assert.equal(r.encounter.kind, 'patrol');
  assert.equal(r.state.patrols[0].alive, true); assert.equal(r.state.forts.length, 0);
  assert.equal('army' in r.encounter, false); assert.equal('pendingEncounter' in r.state, false);
  assert.deepEqual(state, before);
  assert.equal(northStep(state, 1 / 60, {active: true, deployed: 0}).encounter, null);
});

test('permanent event and patrol completion is idempotent and patrol IDs survive array reorder', () => {
  let state = defaultNorth(); state.patrols.reverse();
  state = northComplete(state, 'event', NORTH.events[0].id);
  state = northComplete(state, 'patrol', 'north-patrol-pass');
  assert.equal(state.patrols.find(p => p.id === 'north-patrol-pass').alive, false);
  assert.equal(state.patrols.find(p => p.id === 'north-patrol-watch').alive, true);
  assert.equal(northEntities(state).find(p => p.id === NORTH.events[0].id).claimed, true);
  assert.deepEqual(northComplete(state, 'event', NORTH.events[0].id), state);
  assert.deepEqual(northComplete(state, 'patrol', 'north-patrol-pass'), state);
  assert.deepEqual(northComplete(state, 'fort', 'fake'), state); assert.ok(validateNorth(state));
});

// Independent reference keeps the original ordered Dijkstra implementation so
// endpoint-cache hits, misses, and eviction cannot silently alter route choices.
const referencePoints = NORTH.obstacles.flatMap(o => {
  if (o.type === 'circle') return Array.from({length: 16}, (_, i) => {
    const angle = i * Math.PI / 8, radius = o.r + NORTH.actorRadius + 5;
    return {x: o.x + Math.cos(angle) * radius, y: o.y + Math.sin(angle) * radius};
  });
  return [o.x - NORTH.actorRadius - 3, o.x + o.width + NORTH.actorRadius + 3].flatMap(x =>
    [o.y - NORTH.actorRadius - 3, o.y + o.height + NORTH.actorRadius + 3].map(y => ({x, y})));
}).filter(northWalkable);
const referenceEdges = referencePoints.map(a => referencePoints.map(b => northLineOfSight(a, b) ? distance(a, b) : Infinity));
function referencePath(from, to) {
  if (!northWalkable(from) || !northWalkable(to)) return [];
  if (northLineOfSight(from, to)) return [point(from), point(to)];
  const points = [from, to, ...referencePoints], costs = points.map(() => Infinity), previous = [], used = new Set();
  costs[0] = 0;
  for (let k = 0; k < points.length; k++) {
    let u = -1;
    for (let i = 0; i < points.length; i++) if (!used.has(i) && (u < 0 || costs[i] < costs[u])) u = i;
    if (u < 0 || !Number.isFinite(costs[u])) break;
    if (u === 1) {
      const path = [];
      for (let at = 1; at !== undefined; at = previous[at]) path.unshift(point(points[at]));
      return path;
    }
    used.add(u);
    for (let v = 1; v < points.length; v++) {
      if (used.has(v) || v === u) continue;
      const edge = u >= 2 && v >= 2 ? referenceEdges[u - 2][v - 2] : northLineOfSight(points[u], points[v]) ? distance(points[u], points[v]) : Infinity;
      if (costs[u] + edge < costs[v]) { costs[v] = costs[u] + edge; previous[v] = u; }
    }
  }
  return [];
}

test('cached navigation exactly matches reference Dijkstra for moving, reversed, and reused endpoints', () => {
  for (let i = 0; i < 350; i++) {
    const from = {x: 20 + i * 113 % 1760, y: 20 + i * 71 % 1060};
    const to = {x: 20 + i * 431 % 1760, y: 20 + i * 179 % 1060};
    assert.deepEqual(northPath(from, to), referencePath(from, to), `pair ${i}`);
    assert.deepEqual(northPath(to, from), referencePath(to, from), `reverse ${i}`);
    assert.deepEqual(northPath(from, NORTH.boss), referencePath(from, NORTH.boss), `shared target ${i}`);
  }
});

test('endpoint cache cannot be poisoned by returned paths, reused objects, or cache eviction', () => {
  const from = {x: 350, y: 900}, to = point(NORTH.boss), expected = referencePath(from, to);
  const returned = northPath(from, to);
  returned[1].x = -9000; returned.push({x: NaN, y: NaN});
  assert.deepEqual(northPath(from, to), expected);
  for (let i = 0; i < 210; i++) {
    to.x = 1480 + i; to.y = 205 + i % 5;
    assert.deepEqual(northPath(from, to), referencePath(from, to));
  }
  Object.assign(to, point(NORTH.boss));
  assert.deepEqual(northPath(from, to), expected);
  assert.deepEqual(northPath({x: from.x + .000001, y: from.y}, to), referencePath({x: from.x + .000001, y: from.y}, to), 'endpoint coordinates must not be rounded');
});

test('fixed-step pursuit replay is identical despite unrelated cache queries and JSON reloads', () => {
  let a = defaultNorth(), b = defaultNorth();
  a.player = {x: 780, y: 365}; b.player = {x: 780, y: 365};
  const initialKeys = Object.keys(a).sort();
  for (let frame = 0; frame < 900; frame++) {
    const target = frame < 250 ? {x: 1120, y: 560} : frame < 600 ? {x: 700, y: 550} : NORTH.camp;
    const input = {active: true, target, deployed: 18}, first = northStep(a, 1 / 60, input);
    northPath({x: 350, y: 900}, {x: 1490 + frame % 210, y: 205});
    if (frame % 150 === 0) b = JSON.parse(JSON.stringify(b));
    const second = northStep(b, 1 / 60, input);
    assert.deepEqual(second, first, `replay frame ${frame}`);
    a = first.state; b = second.state;
  }
  assert.deepEqual(Object.keys(a).sort(), initialKeys, 'navigation caches must never become save fields');
  assert.ok(validateNorth(a));
});
