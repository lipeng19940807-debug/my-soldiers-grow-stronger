// One independent navigation cache per map. Campaign inventory belongs to expedition.js.
export function createRegionEngine(config){
 const clone = x => structuredClone(x);
 const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
 const finite = x => typeof x === 'number' && Number.isFinite(x);
 const point = p => p && finite(p.x) && finite(p.y);
 const uint = (x, max = 1e12) => Number.isSafeInteger(x) && x >= 0 && x <= max;
 const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
 const forts = [...config.forts, config.boss];
 const convoys = config.patrolOrigins.filter(origin => origin.convoy);
 const slowZones = config.slowZones ?? [];
 const garrisons = new Map([...forts, ...config.outposts, ...config.patrolOrigins, ...config.events]
  .filter(target => target.companies).map(target => [target.id, target.companies]));
 const columns = Math.ceil(config.width / config.cell), rows = Math.ceil(config.height / config.cell);
 const validIds = (list, allowed) => Array.isArray(list) && new Set(list).size === list.length && list.every(id => allowed.includes(id));
 const expanded = o => ({left: o.x - config.actorRadius, right: o.x + o.width + config.actorRadius, top: o.y - config.actorRadius, bottom: o.y + o.height + config.actorRadius});

 function walkable(p) {
   if (!point(p) || p.x < 20 || p.x > config.width - 20 || p.y < 20 || p.y > config.height - 20) return false;
   return config.obstacles.every(o => {
     if (o.type === 'circle') return distance(p, o) > o.r + config.actorRadius;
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
 function lineOfSight(a, b) {
   if (!walkable(a) || !walkable(b)) return false;
   const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
   return config.obstacles.every(o => {
     if (o.type === 'rect') return !intersectsRect(a, b, expanded(o));
     const t = d2 ? clamp(((o.x - a.x) * dx + (o.y - a.y) * dy) / d2, 0, 1) : 0;
     return Math.hypot(a.x + t * dx - o.x, a.y + t * dy - o.y) > o.r + config.actorRadius;
   });
 }
 const navigationPoints = config.obstacles.flatMap(o => {
   if (o.type === 'circle') return Array.from({length: 16}, (_, i) => {
     const angle = i * Math.PI / 8, radius = o.r + config.actorRadius + 5;
     return {x: o.x + Math.cos(angle) * radius, y: o.y + Math.sin(angle) * radius};
   });
   const b = expanded(o);
   return [b.left - 3, b.right + 3].flatMap(x => [b.top - 3, b.bottom + 3].map(y => ({x, y})));
 }).filter(walkable);
 const navigationEdges = navigationPoints.map(a => navigationPoints.map(b => lineOfSight(a, b) ? distance(a, b) : Infinity));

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
 function path(from, to) {
   if (!walkable(from) || !walkable(to)) return [];
   if (lineOfSight(from, to)) return [{x: from.x, y: from.y}, {x: to.x, y: to.y}];
   const count = navigationPoints.length + 2, goalEdges = edgesToEndpoint(to);
   const costs = new Float64Array(count).fill(Infinity), previous = new Int16Array(count).fill(-1), used = new Uint8Array(count);
   // This is the original algorithm's first (source) expansion, in the same order.
   costs[0] = 0; used[0] = 1;
   for (let i = 0; i < navigationPoints.length; i++) {
     const p = navigationPoints[i];
     if (lineOfSight(from, p)) { costs[i + 2] = distance(from, p); previous[i + 2] = 0; }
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
       goalEdge = goalEdges[u - 2] = lineOfSight(p, to) ? distance(p, to) : Infinity;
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
 function reveal(state,sight=config.sight,center=state.player) {
   const seen = new Set(state.explored);
   for (let y = 0; y < rows; y++) for (let x = 0; x < columns; x++) {
     if (distance(center, {x: x * config.cell + config.cell / 2, y: y * config.cell + config.cell / 2}) <= sight) seen.add(y * columns + x);
   }
   state.explored = [...seen].sort((a, b) => a - b);
 }
 function createState() {
   const state = {version: 1, player: {x: config.camp.x, y: config.camp.y}, explored: [], forts: [], events: [], outposts: [],
     patrols: config.patrolOrigins.map(p => ({id: p.id, x: p.x, y: p.y, alive: true, mode: 'patrol', lostSeconds: 0, routeIndex: 0})),
     retreatId: config.camp.id, elapsed: 0};
   if (convoys.length) state.disruptedConvoys = [];
   reveal(state);
   return state;
 }
 function normalizePatrols(state) {
   if(state.patrols.length===config.patrolOrigins.length)return state;
   const next = clone(state);
   for (const o of config.patrolOrigins) if (!next.patrols.some(p => p.id === o.id))
     next.patrols.push({id:o.id,x:o.x,y:o.y,alive:false,mode:'patrol',lostSeconds:0,routeIndex:0,respawnAt:next.elapsed+15});
   return next;
 }
 function connectedOutposts(state) {
   const connected = new Set([config.camp.id]);
   let changed = true;
   while (changed) {
     changed = false;
     for (const link of config.supplyLinks) {
       if (link.requires && !state.forts.includes(link.requires)) continue;
       for (const [from, to] of [[link.from, link.to], [link.to, link.from]]) {
         if (connected.has(from) && state.outposts.includes(to) && !connected.has(to)) { connected.add(to); changed = true; }
       }
     }
   }
   return config.outposts.filter(p => connected.has(p.id)).map(clone);
 }
 function camps(state) { return [config.camp, ...connectedOutposts(state)]; }
 function nearestCamp(state) {
   return clone(camps(state).reduce((best, p) => distance(state.player, p) < distance(state.player, best) ? p : best, config.camp));
 }
 function atSupply(state) {
   return camps(state).some(p => distance(state.player, p) <= config.supplyRadius && lineOfSight(state.player, p));
 }
 function safePosition(state, pos) { return camps(state).some(p => distance(pos, p) <= p.safeRadius && lineOfSight(pos, p)); }
 function validate(state) {
   if (!state || state.version !== 1 || !walkable(state.player) || !finite(state.elapsed) || state.elapsed < 0 || state.elapsed > 1e12) return false;
   if (!validIds(state.explored, Array.from({length: rows * columns}, (_, i) => i)) ||
       !validIds(state.forts, forts.map(p => p.id)) || !validIds(state.events, config.events.map(p => p.id)) ||
       !validIds(state.outposts, config.outposts.map(p => p.id))) return false;
   if (!Array.isArray(state.patrols) || ![(config.legacyPatrolCount??config.patrolOrigins.length),config.patrolOrigins.length].includes(state.patrols.length) ||
       !validIds(state.patrols.map(p => p?.id), config.patrolOrigins.slice(0,state.patrols.length).map(p => p.id))) return false;
   if (convoys.length ? !validIds(state.disruptedConvoys, convoys.map(p => p.id)) : state.disruptedConvoys !== undefined) return false;
   for (const patrol of state.patrols) {
     const origin = config.patrolOrigins.find(p => p.id === patrol.id);
     if (!walkable(patrol) || typeof patrol.alive !== 'boolean' || !['patrol', 'chase', 'return'].includes(patrol.mode) ||
         !finite(patrol.lostSeconds) || patrol.lostSeconds < 0 || patrol.lostSeconds > config.loseSightSeconds + .25 ||
         (patrol.respawnAt !== undefined && (!finite(patrol.respawnAt) || patrol.respawnAt < 0 || patrol.respawnAt > 1e12)) || !uint(patrol.routeIndex, origin.route.length - 1) || state.forts.includes(origin.sourceId) && patrol.alive) return false;
     if (patrol.departAt !== undefined &&
         (!origin.convoy || !patrol.alive || !finite(patrol.departAt) ||
          patrol.departAt < 0 || patrol.departAt > Math.min(1e12, state.elapsed + origin.convoy.pauseSeconds))) return false;
     if (origin.convoy) {
       const stopped = state.forts.includes(origin.sourceId) || state.disruptedConvoys.includes(patrol.id);
       if (patrol.alive === stopped || patrol.respawnAt !== undefined ||
           (patrol.alive && (patrol.mode !== 'patrol' || patrol.lostSeconds !== 0))) return false;
     }
   }
   return state.retreatId === config.camp.id || connectedOutposts(state).some(p => p.id === state.retreatId);
 }
 function targetFor(state, kind, id) {
   let target;
   if (kind === 'fort' || kind === 'outpost') target = [...forts, ...config.outposts].find(p => p.id === id);
   else if (kind === 'event') target = config.events.find(p => p.id === id);
   else if (kind === 'patrol') {
     const origin = config.patrolOrigins.find(p => p.id === id), patrol = state.patrols.find(p => p.id === id);
     if (origin && patrol) target = {...patrol, ...origin, x:patrol.x, y:patrol.y};
   }
   if (!target) return null;
   const result = {...clone(target), kind: kind === 'outpost' ? 'fort' : kind,
     regionId: config.id, configVersion: config.configVersion,
     enemyCount: target.enemyCount ?? 0, difficulty: target.difficulty ?? 0, terrain: target.terrain ?? 'plain', loot: clone(target.loot)};
   if (target.id === config.boss.id) {
     result.flanksCleared = config.forts.filter(f => state.forts.includes(f.id)).length;
     result.enemyCount = config.boss.enemyCount - result.flanksCleared * config.boss.flankReduction;
     result.baseEnemyCount = config.boss.enemyCount;
   }
   if (convoys.length && (kind === 'fort' || kind === 'outpost')) {
     result.supplyReduction = convoys
       .filter(origin => origin.convoy.destinationId === id && state.disruptedConvoys.includes(origin.id))
       .reduce((sum, origin) => sum + origin.convoy.reduction, 0);
     if (result.supplyReduction) result.enemyCount = Math.max(1, result.enemyCount - result.supplyReduction);
   }
   return result;
 }
 function entities(state) {
   const connected = new Set(connectedOutposts(state).map(p => p.id));
   const visible = p => state.explored.includes(Math.min(rows - 1, Math.floor(p.y / config.cell)) * columns + Math.min(columns - 1, Math.floor(p.x / config.cell)));
   return [
     {...clone(config.camp), visible: true, connected: true, retreat: state.retreatId === config.camp.id},
     {...clone(config.exit), visible: true},
     ...config.outposts.map(p => ({...clone(p), visible: visible(p), cleared: state.outposts.includes(p.id), occupied: state.outposts.includes(p.id), connected: connected.has(p.id), retreat: state.retreatId === p.id})),
     ...forts.map(p => ({...targetFor(state, 'fort', p.id), visible: visible(p), cleared: state.forts.includes(p.id)})),
     ...config.events.map(p => ({...clone(p), visible: visible(p), claimed: state.events.includes(p.id)})),
     ...state.patrols.map(p => ({...targetFor(state, 'patrol', p.id), visible: visible(p), disabled: state.forts.includes(config.patrolOrigins.find(o => o.id === p.id).sourceId)}))
   ].map(p => ({...p, regionId: config.id, configVersion: config.configVersion}));
 }
 function moveDirect(pos, dx, dy) {
   const next = {x: clamp(pos.x + dx, 20, config.width - 20), y: clamp(pos.y + dy, 20, config.height - 20)};
   if (lineOfSight(pos, next)) Object.assign(pos, next);
   else {
     const xOnly = {x: next.x, y: pos.y};
     if (lineOfSight(pos, xOnly)) pos.x = xOnly.x;
     const yOnly = {x: pos.x, y: next.y};
     if (lineOfSight(pos, yOnly)) pos.y = yOnly.y;
   }
 }
 function moveToward(pos, target, amount, mayEnter = () => true) {
   const route = path(pos, target);
   for (let i = 1; i < route.length && amount > 1e-9; i++) {
     const waypoint = route[i], d = distance(pos, waypoint);
     if (d < 1e-9) continue;
     const step = Math.min(d, amount), next = {x: pos.x + (waypoint.x - pos.x) / d * step, y: pos.y + (waypoint.y - pos.y) / d * step};
     if (!mayEnter(next)) break;
     Object.assign(pos, next); amount -= step;
   }
 }
 function movementFactor(point) {
   let factor = 1;
   for (const zone of slowZones) {
     if (point.x >= zone.x && point.x <= zone.x + zone.width && point.y >= zone.y && point.y <= zone.y + zone.height) {
       factor = Math.min(factor, zone.factor);
     }
   }
   return factor;
 }
 function advanceConvoy(patrol, origin, state, delta) {
   if (state.elapsed < (patrol.departAt ?? 0)) return;
   delete patrol.departAt;
   const target = origin.route[patrol.routeIndex];
   moveToward(patrol, target, origin.convoy.speed * movementFactor(patrol) * delta);
   if (distance(patrol, target) >= 1e-8) return;
   if (origin.convoy.pauseAt.includes(patrol.routeIndex)) {
     patrol.departAt = Math.min(1e12, state.elapsed + origin.convoy.pauseSeconds);
   }
   patrol.routeIndex = (patrol.routeIndex + 1) % origin.route.length;
 }
 function step(state, dt, input = {}) {
   return advance(clone(state),dt,input);
 }
 function advance(next, dt, input = {}) {
   const result = {state: next, encounter: null, nearby: null};
   if (!input.active || !finite(dt) || dt <= 0) return result;
   const delta = Math.min(.25, dt);
   const speed = (finite(input.speed) ? clamp(input.speed, 0, config.speed * 2) : config.speed) * movementFactor(next.player);
   next.elapsed = Math.min(1e12, next.elapsed + delta);
   if (point(input.vector)) {
     const length = Math.hypot(input.vector.x, input.vector.y);
     if (length > .0001) moveDirect(next.player, input.vector.x / length * speed * delta, input.vector.y / length * speed * delta);
   } else if (walkable(input.target)) moveToward(next.player, input.target, speed * delta);
   reveal(next,input.sight);
   const protectedPlayer = safePosition(next, next.player);
   for (const patrol of next.patrols) {
     const origin = config.patrolOrigins.find(p => p.id === patrol.id);
     if (origin.convoy) {
       if (!patrol.alive) continue;
       advanceConvoy(patrol, origin, next, delta);
       if (!protectedPlayer && input.deployed !== false && input.deployed !== 0 &&
           distance(patrol, next.player) < config.captureRadius && lineOfSight(patrol, next.player)) {
         result.encounter = targetFor(next, 'patrol', patrol.id); break;
       }
       continue;
     }
     if (!patrol.alive && origin.scout && !next.forts.includes(origin.sourceId) && next.elapsed >= (patrol.respawnAt ?? Infinity) && distance(origin,next.player)>280 && !safePosition(next,origin)) {
       const angle=((input.seed??7319)+Math.floor(next.elapsed)*97+origin.id.length*37)*.73,spawn={x:origin.x+Math.cos(angle)*35,y:origin.y+Math.sin(angle)*35};const point=walkable(spawn)&&distance(spawn,next.player)>280&&!safePosition(next,spawn)?spawn:origin;
       Object.assign(patrol,{x:point.x,y:point.y,alive:true,mode:'patrol',lostSeconds:0,routeIndex:Math.abs((input.seed??7319)+Math.floor(next.elapsed))%origin.route.length});delete patrol.respawnAt;
     }
     if (!patrol.alive || next.forts.includes(origin.sourceId)) { patrol.alive = false; continue; }
     const playerDistance = distance(patrol, next.player);
     const sees = (!origin.scout||!next.patrols.some(other=>other!==patrol&&other.alive&&other.mode==='chase')) && !protectedPlayer && playerDistance <= (origin.scout ? 190 : config.detectionRadius) && lineOfSight(patrol, next.player);
     if (patrol.mode === 'patrol' && sees) { patrol.mode = 'chase'; patrol.lostSeconds = 0; }
     if (patrol.mode === 'chase') {
       patrol.lostSeconds = sees ? 0 : Math.min(config.loseSightSeconds + .25, patrol.lostSeconds + delta);
       if (protectedPlayer || distance(patrol, origin) > config.leashRadius || patrol.lostSeconds >= config.loseSightSeconds) { patrol.mode = 'return'; patrol.lostSeconds = 0; }
     }
     const travelFactor = movementFactor(patrol);
     if (patrol.mode === 'chase') moveToward(patrol, next.player, config.chaseSpeed * delta * travelFactor, p => !safePosition(next, p));
     else if (patrol.mode === 'return') {
       moveToward(patrol, origin, config.returnSpeed * delta * travelFactor);
       if (distance(patrol, origin) < 1) { patrol.mode = 'patrol'; patrol.lostSeconds = 0; patrol.routeIndex = 0; }
     } else {
       const target = origin.route[patrol.routeIndex];
       moveToward(patrol, target, config.patrolSpeed * delta * travelFactor, p => !safePosition(next, p));
       if (distance(patrol, target) < 2) patrol.routeIndex = (patrol.routeIndex + 1) % origin.route.length;
     }
     if (!protectedPlayer && input.deployed !== false && input.deployed !== 0 && patrol.mode === 'chase' &&
         distance(patrol, next.player) < config.captureRadius && lineOfSight(patrol, next.player)) {
       result.encounter = targetFor(next, 'patrol', patrol.id); break;
     }
   }
   if(input.includeNearby!==false)result.nearby = entities(next).find(p => p.kind !== 'patrol' && p.visible && !p.cleared && !p.claimed && distance(p, next.player) < 80 && lineOfSight(p, next.player)) ?? null;
   return result;
 }
 // Settlement calls these only after validating the parent encounter. Repeating
 // completion is idempotent; it never implies that loot should be awarded again.
 function complete(state, kind, id) {
   const next = clone(state), target = targetFor(next, kind, id);
   if (!target) return next;
   if (kind === 'fort' || kind === 'outpost') {
     const list = config.outposts.some(p => p.id === id) ? next.outposts : next.forts;
     if (!list.includes(id)) {
       list.push(id);
       if (target.beaconRadius) reveal(next, target.beaconRadius, target);
     }
     for (const patrol of next.patrols) if (config.patrolOrigins.find(o => o.id === patrol.id).sourceId === id) {
       Object.assign(patrol, {alive:false, mode:'return', lostSeconds:0});
       delete patrol.departAt;
     }
   } else if (kind === 'event' && !next.events.includes(id)) next.events.push(id);
   else if (kind === 'patrol') {
     const patrol = next.patrols.find(p => p.id === id);
     if (!patrol.alive) return next;
     Object.assign(patrol, {alive:false, mode:'return', lostSeconds:0});
     delete patrol.departAt;
     if (target.scout) patrol.respawnAt = next.elapsed + 90 + Math.floor(next.elapsed * 17) % 41;
     if (target.convoy) next.disruptedConvoys.push(id);
   }
   return next;
 }
 function repairOutpost(state, id) {
   const target = config.outposts.find(p => p.id === id), cost = target ? clone(target.repairCost) : null;
   const fail = message => ({ok: false, state: clone(state), cost, message});
   if (!target) return fail('驿站不存在');
   if (state.outposts.includes(id)) return fail('该驿站已经占领');
   if (distance(state.player, target) > config.interactionRadius || !lineOfSight(state.player, target)) return fail('请靠近驿站修复');
   return {ok: true, state: complete(state, 'fort', id), cost, message: '驿站修复完成'};
 }
 function setRetreat(state, id) {
   const target = camps(state).find(p => p.id === id);
   if (!target) return {ok: false, state: clone(state), message: '只能选择已连通驿站或入口营地'};
   if (distance(state.player, target) > config.supplyRadius || !lineOfSight(state.player, target)) return {ok: false, state: clone(state), message: '请靠近该营地或驿站'};
   return {ok: true, state: {...clone(state), retreatId: id}, message: '已设置安全回撤点'};
 }
 function retreatPoint(state) {
   return clone(camps(state).find(p => p.id === state.retreatId) ?? config.camp);
 }
 function levelCap(state) {
   return Math.max(10, ...forts.filter(f => state.forts.includes(f.id)).map(f => f.levelCap));
 }
 const garrisonCompanies = id => garrisons.get(id);
 return Object.freeze({config,walkable,lineOfSight,path,createState,normalizePatrols,connectedOutposts,nearestCamp,atSupply,validate,targetFor,entities,step,advance,complete,repairOutpost,setRetreat,retreatPoint,levelCap,movementFactor,garrisonCompanies});
}
