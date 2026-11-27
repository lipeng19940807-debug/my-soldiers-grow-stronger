// North is a pure region model. Resources, army, days and encounter settlement
// remain owned by expedition.js; nothing in this module can grant troops or loot.
const freeze = value => {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
};
const reward = (gold, food, xp, materials, spirit) => ({gold, food, xp, materials, spirit});
export const NORTH = freeze({
  id: 'north', name: '北境驿路', configVersion: 2,
  width: 1800, height: 1100, cell: 100, sight: 190, speed: 150,
  actorRadius: 14, interactionRadius: 100, supplyRadius: 100,
  detectionRadius: 245, captureRadius: 38, chaseSpeed: 86,
  patrolSpeed: 30, returnSpeed: 65, leashRadius: 500, loseSightSeconds: 2.5,
  camp: {id: 'north-camp', kind: 'camp', name: '南麓营地', x: 170, y: 910, safeRadius: 135},
  exit: {id: 'north-exit', kind: 'exit', name: '返回河谷', x: 95, y: 985},
  outposts: [
    {id: 'north-relay-west', kind: 'outpost', name: '南路驿站', x: 490, y: 885,
      enemyCount: 60, difficulty: 5, terrain: 'plain', repairCost: {gold: 120, materials: 20},
      safeRadius: 110, loot: reward(360, 90, 70, 35, 12)},
    {id: 'north-relay-east', kind: 'outpost', name: '石桥驿站', x: 1090, y: 820,
      enemyCount: 95, difficulty: 8, terrain: 'bridge', repairCost: {gold: 220, materials: 35},
      safeRadius: 110, loot: reward(600, 130, 100, 55, 18)},
    {id: 'north-relay-ridge', kind: 'outpost', name: '北岭驿站', x: 1400, y: 365,
      enemyCount: 135, difficulty: 12, terrain: 'forest', repairCost: {gold: 340, materials: 50},
      safeRadius: 110, loot: reward(900, 170, 150, 80, 25)}
  ],
  forts: [
    {id: 'north-pass', kind: 'fort', name: '风口关隘', x: 1050, y: 365,
      enemyCount: 85, difficulty: 8, terrain: 'bridge', levelCap: 20,
      disables: ['north-patrol-pass'], loot: reward(1400, 180, 220, 120, 40)},
    {id: 'north-watch', kind: 'fort', name: '东路军寨', x: 1425, y: 650,
      enemyCount: 150, difficulty: 14, terrain: 'forest', levelCap: 25,
      disables: ['north-patrol-watch'], loot: reward(2200, 240, 320, 170, 60)}
  ],
  boss: {id: 'north-citadel', kind: 'fort', boss: true, name: '北境要塞', x: 1620, y: 205,
    enemyCount: 280, difficulty: 22, terrain: 'plain', levelCap: 30,
    flankReduction: 60, disables: ['north-patrol-citadel'], loot: reward(4200, 360, 600, 280, 100)},
  events: [
    {id: 'north-event-supply', kind: 'event', eventType: 'supply', name: '山脚辎重', x: 415, y: 680,
      loot: reward(60, 80, 0, 0, 0)},
    {id: 'north-event-cache', kind: 'event', eventType: 'cache', name: '旧道营材', x: 650, y: 225,
      loot: reward(80, 40, 0, 30, 0)},
    {id: 'north-event-ambush', kind: 'event', eventType: 'ambush', name: '林中伏兵', x: 1120, y: 560,
      enemyCount: 90, difficulty: 7, terrain: 'forest', loot: reward(650, 95, 110, 55, 20)},
    {id: 'north-event-merchant', kind: 'event', eventType: 'merchant', name: '北路行商', x: 1570, y: 905,
      cost: {gold: 40}, loot: reward(0, 100, 0, 0, 0)}
  ],
  patrolOrigins: [
    {id: 'north-patrol-pass', kind: 'patrol', name: '风口巡逻队', x: 720, y: 365, sourceId: 'north-pass',
      route: [{x: 710, y: 365}, {x: 985, y: 365}, {x: 1090, y: 475}, {x: 985, y: 365}],
      enemyCount: 65, difficulty: 6, terrain: 'bridge', loot: reward(300, 45, 60, 30, 10)},
    {id: 'north-patrol-watch', kind: 'patrol', name: '东路巡逻队', x: 1295, y: 650, sourceId: 'north-watch',
      route: [{x: 1295, y: 650}, {x: 1450, y: 780}, {x: 1580, y: 650}, {x: 1450, y: 510}],
      enemyCount: 100, difficulty: 10, terrain: 'forest', loot: reward(480, 65, 95, 45, 16)},
    {id: 'north-patrol-citadel', kind: 'patrol', name: '要塞巡逻队', x: 1540, y: 285, sourceId: 'north-citadel',
      route: [{x: 1540, y: 285}, {x: 1510, y: 150}, {x: 1700, y: 170}, {x: 1670, y: 350}],
      enemyCount: 145, difficulty: 15, terrain: 'plain', loot: reward(700, 85, 130, 65, 22)},
    {id: 'north-scout-west', kind: 'patrol', name: '西路散兵', x: 410, y: 460, sourceId: 'north-pass', scout: true,
      route: [{x: 410, y: 460}, {x: 660, y: 460}, {x: 700, y: 690}], enemyCount: 24, difficulty: 3, terrain: 'plain', loot: reward(35, 10, 12, 6, 2)},
    {id: 'north-scout-south', kind: 'patrol', name: '南路散兵', x: 700, y: 780, sourceId: 'north-watch', scout: true,
      route: [{x: 700, y: 780}, {x: 750, y: 650}, {x: 700, y: 690}], enemyCount: 30, difficulty: 4, terrain: 'forest', loot: reward(40, 12, 14, 7, 2)},
    {id: 'north-scout-east', kind: 'patrol', name: '东路散兵', x: 1470, y: 860, sourceId: 'north-citadel', scout: true,
      route: [{x: 1470, y: 860}, {x: 1640, y: 760}, {x: 1640, y: 940}], enemyCount: 36, difficulty: 5, terrain: 'plain', loot: reward(45, 14, 16, 8, 3)}
  ],
  // Two crossings and four links make two route loops. These are visible roads,
  // not invisible corridors: ordinary ground is walkable too.
  roads: [
    {id: 'north-short-road', name: '风口近路', points: [{x: 170, y: 910}, {x: 400, y: 640}, {x: 400, y: 440}, {x: 700, y: 365}, {x: 1050, y: 365}, {x: 1400, y: 365}, {x: 1620, y: 205}]},
    {id: 'north-supply-road', name: '南路驿道', points: [{x: 170, y: 910}, {x: 490, y: 885}, {x: 740, y: 820}, {x: 1090, y: 820}, {x: 1425, y: 650}, {x: 1400, y: 365}, {x: 1620, y: 205}]},
    {id: 'north-west-link', name: '河西联络道', points: [{x: 490, y: 885}, {x: 700, y: 690}, {x: 740, y: 500}, {x: 700, y: 365}]},
    {id: 'north-east-link', name: '河东联络道', points: [{x: 1090, y: 820}, {x: 1050, y: 650}, {x: 1050, y: 365}]}
  ],
  obstacles: [
    {id: 'river-north', type: 'rect', terrain: 'river', x: 830, y: 0, width: 90, height: 310},
    {id: 'river-middle', type: 'rect', terrain: 'river', x: 830, y: 420, width: 90, height: 340},
    {id: 'river-south', type: 'rect', terrain: 'river', x: 830, y: 880, width: 90, height: 220},
    {id: 'west-ridge', type: 'circle', terrain: 'rock', x: 560, y: 560, r: 95},
    {id: 'east-ridge', type: 'circle', terrain: 'rock', x: 1250, y: 475, r: 80},
    {id: 'north-ridge', type: 'circle', terrain: 'rock', x: 1260, y: 180, r: 65},
    {id: 'south-ridge', type: 'circle', terrain: 'rock', x: 1260, y: 970, r: 65}
  ],
  bridges: [{x: 810, y: 310, width: 130, height: 110}, {x: 810, y: 760, width: 130, height: 120}],
  supplyLinks: [
    {from: 'north-camp', to: 'north-relay-west'},
    {from: 'north-relay-west', to: 'north-relay-east'},
    {from: 'north-camp', to: 'north-relay-ridge', requires: 'north-pass'},
    {from: 'north-relay-east', to: 'north-relay-ridge', requires: 'north-watch'}
  ]
});
const clone = x => structuredClone(x);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const finite = x => typeof x === 'number' && Number.isFinite(x);
const point = p => p && finite(p.x) && finite(p.y);
const uint = (x, max = 1e12) => Number.isSafeInteger(x) && x >= 0 && x <= max;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const forts = [...NORTH.forts, NORTH.boss];
const columns = Math.ceil(NORTH.width / NORTH.cell), rows = Math.ceil(NORTH.height / NORTH.cell);
const validIds = (list, allowed) => Array.isArray(list) && new Set(list).size === list.length && list.every(id => allowed.includes(id));
const expanded = o => ({left: o.x - NORTH.actorRadius, right: o.x + o.width + NORTH.actorRadius, top: o.y - NORTH.actorRadius, bottom: o.y + o.height + NORTH.actorRadius});

export function northWalkable(p) {
  if (!point(p) || p.x < 20 || p.x > NORTH.width - 20 || p.y < 20 || p.y > NORTH.height - 20) return false;
  return NORTH.obstacles.every(o => {
    if (o.type === 'circle') return distance(p, o) > o.r + NORTH.actorRadius;
    const b = expanded(o);
    return p.x < b.left || p.x > b.right || p.y < b.top || p.y > b.bottom;
  });
}
function intersectsRect(a, b, rect) {
  let low = 0, high = 1;
  for (const [axis, min, max] of [['x', rect.left, rect.right], ['y', rect.top, rect.bottom]]) {
    const delta = b[axis] - a[axis];
    if (Math.abs(delta) < 1e-12) { if (a[axis] < min || a[axis] > max) return false; }
    else {
      const u = (min - a[axis]) / delta, v = (max - a[axis]) / delta;
      low = Math.max(low, Math.min(u, v)); high = Math.min(high, Math.max(u, v));
      if (low > high) return false;
    }
  }
  return true;
}
export function northLineOfSight(a, b) {
  if (!northWalkable(a) || !northWalkable(b)) return false;
  const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
  return NORTH.obstacles.every(o => {
    if (o.type === 'rect') return !intersectsRect(a, b, expanded(o));
    const t = d2 ? clamp(((o.x - a.x) * dx + (o.y - a.y) * dy) / d2, 0, 1) : 0;
    return Math.hypot(a.x + t * dx - o.x, a.y + t * dy - o.y) > o.r + NORTH.actorRadius;
  });
}
const navigationPoints = NORTH.obstacles.flatMap(o => {
  if (o.type === 'circle') return Array.from({length: 16}, (_, i) => {
    const angle = i * Math.PI / 8, radius = o.r + NORTH.actorRadius + 5;
    return {x: o.x + Math.cos(angle) * radius, y: o.y + Math.sin(angle) * radius};
  });
  const b = expanded(o);
  return [b.left - 3, b.right + 3].flatMap(x => [b.top - 3, b.bottom + 3].map(y => ({x, y})));
}).filter(northWalkable);
const navigationEdges = navigationPoints.map(a => navigationPoints.map(b => northLineOfSight(a, b) ? distance(a, b) : Infinity));

// Prebuild ordered finite neighbors once. Querying the graph no longer scans
// impassable edges or allocates a Set for every moving squad/patrol.
const navigationNeighbors = navigationEdges.map(row => row.flatMap((cost, index) => Number.isFinite(cost) ? [{index: index + 2, cost}] : []));
// Only exact endpoint visibility is cached, never a moving actor's whole path.
// Terrain is frozen for this config version. The small FIFO bound also covers
// continuously moving chase targets without retaining an unbounded history.
const endpointEdges = new Map(), endpointCacheLimit = 96;
function edgesToEndpoint(target) {
  const key = `${target.x},${target.y}`;
  let edges = endpointEdges.get(key);
  if (!edges) {
    // Laziness matters for chase targets that move each frame: only inspect
    // endpoints the search actually expands, rather than all 72 graph nodes.
    edges = new Float64Array(navigationPoints.length).fill(NaN);
    if (endpointEdges.size >= endpointCacheLimit) endpointEdges.delete(endpointEdges.keys().next().value);
    endpointEdges.set(key, edges);
  }
  return edges;
}

// The same visibility graph is used by click movement, pursuit, and return.
// Path includes both endpoints. [] means the target cannot legally be reached.
export function northPath(from, to) {
  if (!northWalkable(from) || !northWalkable(to)) return [];
  if (northLineOfSight(from, to)) return [{x: from.x, y: from.y}, {x: to.x, y: to.y}];
  const count = navigationPoints.length + 2, goalEdges = edgesToEndpoint(to);
  const costs = new Float64Array(count).fill(Infinity), previous = new Int16Array(count).fill(-1), used = new Uint8Array(count);
  // This is the original algorithm's first (source) expansion, in the same order.
  costs[0] = 0; used[0] = 1;
  for (let i = 0; i < navigationPoints.length; i++) {
    const p = navigationPoints[i];
    if (northLineOfSight(from, p)) { costs[i + 2] = distance(from, p); previous[i + 2] = 0; }
  }
  for (let k = 1; k < count; k++) {
    let u = -1;
    for (let i = 1; i < count; i++) if (!used[i] && (u < 0 || costs[i] < costs[u])) u = i;
    if (u < 0 || !Number.isFinite(costs[u])) break;
    if (u === 1) {
      const path = [];
      for (let at = 1; at !== -1; at = previous[at]) {
        const p = at === 0 ? from : at === 1 ? to : navigationPoints[at - 2];
        path.unshift({x: p.x, y: p.y});
      }
      return path;
    }
    used[u] = 1;
    // Goal is index 1 in the original graph, so it is relaxed before neighbors.
    let goalEdge = goalEdges[u - 2];
    if (Number.isNaN(goalEdge)) {
      const p = navigationPoints[u - 2];
      goalEdge = goalEdges[u - 2] = northLineOfSight(p, to) ? distance(p, to) : Infinity;
    }
    if (costs[u] + goalEdge < costs[1]) { costs[1] = costs[u] + goalEdge; previous[1] = u; }
    for (const edge of navigationNeighbors[u - 2]) {
      if (!used[edge.index] && costs[u] + edge.cost < costs[edge.index]) {
        costs[edge.index] = costs[u] + edge.cost; previous[edge.index] = u;
      }
    }
  }
  return [];
}
function reveal(state,sight=NORTH.sight) {
  const seen = new Set(state.explored);
  for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
    if (distance(state.player, {x: x * NORTH.cell + NORTH.cell / 2, y: y * NORTH.cell + NORTH.cell / 2}) <= sight) seen.add(y * columns + x);
  }
  state.explored = [...seen].sort((a, b) => a - b);
}
export function defaultNorth() {
  const state = {version: 1, player: {x: NORTH.camp.x, y: NORTH.camp.y}, explored: [], forts: [], events: [], outposts: [],
    patrols: NORTH.patrolOrigins.map(p => ({id: p.id, x: p.x, y: p.y, alive: true, mode: 'patrol', lostSeconds: 0, routeIndex: 0})),
    retreatId: NORTH.camp.id, elapsed: 0};
  reveal(state);
  return state;
}
export function normalizeNorthPatrols(state) {
  if(state.patrols.length===NORTH.patrolOrigins.length)return state;
  const next = clone(state);
  for (const o of NORTH.patrolOrigins) if (!next.patrols.some(p => p.id === o.id))
    next.patrols.push({id:o.id,x:o.x,y:o.y,alive:false,mode:'patrol',lostSeconds:0,routeIndex:0,respawnAt:next.elapsed+15});
  return next;
}
export function connectedOutposts(state) {
  const connected = new Set([NORTH.camp.id]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const link of NORTH.supplyLinks) {
      if (link.requires && !state.forts.includes(link.requires)) continue;
      for (const [from, to] of [[link.from, link.to], [link.to, link.from]]) {
        if (connected.has(from) && state.outposts.includes(to) && !connected.has(to)) { connected.add(to); changed = true; }
      }
    }
  }
  return NORTH.outposts.filter(p => connected.has(p.id)).map(clone);
}
function camps(state) { return [NORTH.camp, ...connectedOutposts(state)]; }
export function nearestNorthCamp(state) {
  return clone(camps(state).reduce((best, p) => distance(state.player, p) < distance(state.player, best) ? p : best, NORTH.camp));
}
export function northAtSupply(state) {
  return camps(state).some(p => distance(state.player, p) <= NORTH.supplyRadius && northLineOfSight(state.player, p));
}
function safePosition(state, pos) { return camps(state).some(p => distance(pos, p) <= p.safeRadius && northLineOfSight(pos, p)); }
export function validateNorth(state) {
  if (!state || state.version !== 1 || !northWalkable(state.player) || !finite(state.elapsed) || state.elapsed < 0 || state.elapsed > 1e12) return false;
  if (!validIds(state.explored, Array.from({length: rows * columns}, (_, i) => i)) ||
      !validIds(state.forts, forts.map(p => p.id)) || !validIds(state.events, NORTH.events.map(p => p.id)) ||
      !validIds(state.outposts, NORTH.outposts.map(p => p.id))) return false;
  if (!Array.isArray(state.patrols) || ![3, NORTH.patrolOrigins.length].includes(state.patrols.length) ||
      !validIds(state.patrols.map(p => p?.id), NORTH.patrolOrigins.slice(0,state.patrols.length).map(p => p.id))) return false;
  for (const patrol of state.patrols) {
    const origin = NORTH.patrolOrigins.find(p => p.id === patrol.id);
    if (!northWalkable(patrol) || typeof patrol.alive !== 'boolean' || !['patrol', 'chase', 'return'].includes(patrol.mode) ||
        !finite(patrol.lostSeconds) || patrol.lostSeconds < 0 || patrol.lostSeconds > NORTH.loseSightSeconds + .25 ||
        (patrol.respawnAt !== undefined && (!finite(patrol.respawnAt) || patrol.respawnAt < 0 || patrol.respawnAt > 1e12)) || !uint(patrol.routeIndex, origin.route.length - 1) || state.forts.includes(origin.sourceId) && patrol.alive) return false;
  }
  return state.retreatId === NORTH.camp.id || connectedOutposts(state).some(p => p.id === state.retreatId);
}
export function northTarget(state, kind, id) {
  let target;
  if (kind === 'fort' || kind === 'outpost') target = [...forts, ...NORTH.outposts].find(p => p.id === id);
  else if (kind === 'event') target = NORTH.events.find(p => p.id === id);
  else if (kind === 'patrol') {
    const origin = NORTH.patrolOrigins.find(p => p.id === id), patrol = state.patrols.find(p => p.id === id);
    if (origin && patrol) target = {...patrol, ...origin, x:patrol.x, y:patrol.y};
  }
  if (!target) return null;
  const result = {...clone(target), kind: kind === 'outpost' ? 'fort' : kind,
    regionId: NORTH.id, configVersion: NORTH.configVersion,
    enemyCount: target.enemyCount ?? 0, difficulty: target.difficulty ?? 0, terrain: target.terrain ?? 'plain', loot: clone(target.loot)};
  if (target.id === NORTH.boss.id) {
    result.flanksCleared = NORTH.forts.filter(f => state.forts.includes(f.id)).length;
    result.enemyCount = NORTH.boss.enemyCount - result.flanksCleared * NORTH.boss.flankReduction;
    result.baseEnemyCount = NORTH.boss.enemyCount;
  }
  return result;
}
export function northEntities(state) {
  const connected = new Set(connectedOutposts(state).map(p => p.id));
  const visible = p => state.explored.includes(Math.min(rows - 1, Math.floor(p.y / NORTH.cell)) * columns + Math.min(columns - 1, Math.floor(p.x / NORTH.cell)));
  return [
    {...clone(NORTH.camp), visible: true, connected: true, retreat: state.retreatId === NORTH.camp.id},
    {...clone(NORTH.exit), visible: true},
    ...NORTH.outposts.map(p => ({...clone(p), visible: visible(p), cleared: state.outposts.includes(p.id), occupied: state.outposts.includes(p.id), connected: connected.has(p.id), retreat: state.retreatId === p.id})),
    ...forts.map(p => ({...northTarget(state, 'fort', p.id), visible: visible(p), cleared: state.forts.includes(p.id)})),
    ...NORTH.events.map(p => ({...clone(p), visible: visible(p), claimed: state.events.includes(p.id)})),
    ...state.patrols.map(p => ({...northTarget(state, 'patrol', p.id), visible: visible(p), disabled: state.forts.includes(NORTH.patrolOrigins.find(o => o.id === p.id).sourceId)}))
  ].map(p => ({...p, regionId: NORTH.id, configVersion: NORTH.configVersion}));
}
function moveDirect(pos, dx, dy) {
  const next = {x: clamp(pos.x + dx, 20, NORTH.width - 20), y: clamp(pos.y + dy, 20, NORTH.height - 20)};
  if (northLineOfSight(pos, next)) Object.assign(pos, next);
  else {
    const xOnly = {x: next.x, y: pos.y};
    if (northLineOfSight(pos, xOnly)) pos.x = xOnly.x;
    const yOnly = {x: pos.x, y: next.y};
    if (northLineOfSight(pos, yOnly)) pos.y = yOnly.y;
  }
}
function moveToward(pos, target, amount, mayEnter = () => true) {
  const path = northPath(pos, target);
  for (let i = 1; i < path.length && amount > 1e-9; i++) {
    const waypoint = path[i], d = distance(pos, waypoint);
    if (d < 1e-9) continue;
    const step = Math.min(d, amount), next = {x: pos.x + (waypoint.x - pos.x) / d * step, y: pos.y + (waypoint.y - pos.y) / d * step};
    if (!mayEnter(next)) break;
    Object.assign(pos, next); amount -= step;
  }
}
export function northStep(state, dt, input = {}) {
  return advanceNorthState(clone(state),dt,input);
}
export function advanceNorthState(next, dt, input = {}) {
  const result = {state: next, encounter: null, nearby: null};
  if (!input.active || !finite(dt) || dt <= 0) return result;
  const delta = Math.min(.25, dt), speed = finite(input.speed) ? clamp(input.speed, 0, NORTH.speed * 2) : NORTH.speed;
  next.elapsed = Math.min(1e12, next.elapsed + delta);
  if (point(input.vector)) {
    const length = Math.hypot(input.vector.x, input.vector.y);
    if (length > .0001) moveDirect(next.player, input.vector.x / length * speed * delta, input.vector.y / length * speed * delta);
  } else if (northWalkable(input.target)) moveToward(next.player, input.target, speed * delta);
  reveal(next,input.sight);
  const protectedPlayer = safePosition(next, next.player);
  for (const patrol of next.patrols) {
    const origin = NORTH.patrolOrigins.find(p => p.id === patrol.id);
    if (!patrol.alive && origin.scout && !next.forts.includes(origin.sourceId) && next.elapsed >= (patrol.respawnAt ?? Infinity) && distance(origin,next.player)>280 && !safePosition(next,origin)) {
      const angle=((input.seed??7319)+Math.floor(next.elapsed)*97+origin.id.length*37)*.73,spawn={x:origin.x+Math.cos(angle)*35,y:origin.y+Math.sin(angle)*35};const point=northWalkable(spawn)&&distance(spawn,next.player)>280&&!safePosition(next,spawn)?spawn:origin;
      Object.assign(patrol,{x:point.x,y:point.y,alive:true,mode:'patrol',lostSeconds:0,routeIndex:Math.abs((input.seed??7319)+Math.floor(next.elapsed))%origin.route.length});delete patrol.respawnAt;
    }
    if (!patrol.alive || next.forts.includes(origin.sourceId)) { patrol.alive = false; continue; }
    const playerDistance = distance(patrol, next.player);
    const sees = (!origin.scout||!next.patrols.some(other=>other!==patrol&&other.alive&&other.mode==='chase')) && !protectedPlayer && playerDistance <= (origin.scout ? 190 : NORTH.detectionRadius) && northLineOfSight(patrol, next.player);
    if (patrol.mode === 'patrol' && sees) { patrol.mode = 'chase'; patrol.lostSeconds = 0; }
    if (patrol.mode === 'chase') {
      patrol.lostSeconds = sees ? 0 : Math.min(NORTH.loseSightSeconds + .25, patrol.lostSeconds + delta);
      if (protectedPlayer || distance(patrol, origin) > NORTH.leashRadius || patrol.lostSeconds >= NORTH.loseSightSeconds) { patrol.mode = 'return'; patrol.lostSeconds = 0; }
    }
    if (patrol.mode === 'chase') moveToward(patrol, next.player, NORTH.chaseSpeed * delta, p => !safePosition(next, p));
    else if (patrol.mode === 'return') {
      moveToward(patrol, origin, NORTH.returnSpeed * delta);
      if (distance(patrol, origin) < 1) { patrol.mode = 'patrol'; patrol.lostSeconds = 0; patrol.routeIndex = 0; }
    } else {
      const target = origin.route[patrol.routeIndex];
      moveToward(patrol, target, NORTH.patrolSpeed * delta, p => !safePosition(next, p));
      if (distance(patrol, target) < 2) patrol.routeIndex = (patrol.routeIndex + 1) % origin.route.length;
    }
    if (!protectedPlayer && input.deployed !== false && input.deployed !== 0 && patrol.mode === 'chase' &&
        distance(patrol, next.player) < NORTH.captureRadius && northLineOfSight(patrol, next.player)) {
      result.encounter = northTarget(next, 'patrol', patrol.id); break;
    }
  }
  if(input.includeNearby!==false)result.nearby = northEntities(next).find(p => p.kind !== 'patrol' && p.visible && !p.cleared && !p.claimed && distance(p, next.player) < 80 && northLineOfSight(p, next.player)) ?? null;
  return result;
}
// Settlement calls these only after validating the parent encounter. Repeating
// completion is idempotent; it never implies that loot should be awarded again.
export function northComplete(state, kind, id) {
  const next = clone(state), target = northTarget(next, kind, id);
  if (!target) return next;
  if (kind === 'fort' || kind === 'outpost') {
    const list = NORTH.outposts.some(p => p.id === id) ? next.outposts : next.forts;
    if (!list.includes(id)) list.push(id);
    for (const patrol of next.patrols) if (NORTH.patrolOrigins.find(o => o.id === patrol.id).sourceId === id) { patrol.alive = false; patrol.mode = 'return'; patrol.lostSeconds = 0; }
  } else if (kind === 'event' && !next.events.includes(id)) next.events.push(id);
  else if (kind === 'patrol') { const patrol = next.patrols.find(p => p.id === id); patrol.alive = false; patrol.mode = 'return'; patrol.lostSeconds = 0; if(target.scout)patrol.respawnAt=next.elapsed+90+Math.floor(next.elapsed*17)%41; }
  return next;
}
export function northRepairOutpost(state, id) {
  const target = NORTH.outposts.find(p => p.id === id), cost = target ? clone(target.repairCost) : null;
  const fail = message => ({ok: false, state: clone(state), cost, message});
  if (!target) return fail('驿站不存在');
  if (state.outposts.includes(id)) return fail('该驿站已经占领');
  if (distance(state.player, target) > NORTH.interactionRadius || !northLineOfSight(state.player, target)) return fail('请靠近驿站修复');
  return {ok: true, state: northComplete(state, 'fort', id), cost, message: '驿站修复完成'};
}
export function northSetRetreat(state, id) {
  const target = camps(state).find(p => p.id === id);
  if (!target) return {ok: false, state: clone(state), message: '只能选择已连通驿站或入口营地'};
  if (distance(state.player, target) > NORTH.supplyRadius || !northLineOfSight(state.player, target)) return {ok: false, state: clone(state), message: '请靠近该营地或驿站'};
  return {ok: true, state: {...clone(state), retreatId: id}, message: '已设置安全回撤点'};
}
export function northRetreatPoint(state) {
  return clone(camps(state).find(p => p.id === state.retreatId) ?? NORTH.camp);
}
export function northLevelCap(state) {
  return Math.max(10, ...forts.filter(f => state.forts.includes(f.id)).map(f => f.levelCap));
}
