import {createRegionEngine} from './regions/region-engine.js';

const freeze = value => {
 if (value && typeof value === 'object') {
  Object.values(value).forEach(freeze);
  Object.freeze(value);
 }
 return value;
};

const reward = (gold, food, xp, materials, spirit) => ({gold, food, xp, materials, spirit});
const points = pairs => pairs.map(([x, y]) => ({x, y}));
const convoyRoad = points([[720, 355], [895, 240], [1135, 220], [1360, 310], [1640, 235]]);

export const NORTH_DESERT_EXIT = freeze({
 id: 'north-desert-exit', kind: 'exit', name: '北境东北山口', x: 1720, y: 110,
});

export const DESERT = freeze({
 id: 'desert', name: '赤沙焦土', configVersion: 2,
 width: 1800, height: 1100, cell: 100, sight: 190, speed: 150,
 actorRadius: 14, interactionRadius: 100, supplyRadius: 100,
 detectionRadius: 230, captureRadius: 38, chaseSpeed: 84,
 patrolSpeed: 34, returnSpeed: 65, leashRadius: 420, loseSightSeconds: 2.5,
 camp: {id: 'desert-camp', kind: 'camp', name: '风蚀营地', x: 180, y: 865, safeRadius: 138},
 exit: {id: 'desert-exit', kind: 'exit', name: '返回北境', x: 80, y: 945},
 outposts: [
  {id: 'desert-beacon-west', kind: 'outpost', name: '砂脊烽火台', x: 460, y: 645,
   enemyCount: 120, difficulty: 14, terrain: 'plain', beaconRadius: 530, safeRadius: 115,
   repairCost: {gold: 260, materials: 55}, loot: reward(900, 180, 135, 75, 28),
   companies: [[23, 40], [30, 30], [34, 30]]},
  {id: 'desert-beacon-east', kind: 'outpost', name: '余烬烽火台', x: 1270, y: 790,
   enemyCount: 155, difficulty: 18, terrain: 'plain', beaconRadius: 525, safeRadius: 110,
   repairCost: {gold: 420, materials: 75}, loot: reward(1350, 210, 185, 100, 36),
   companies: [[32, 40], [36, 35], [37, 25]]}
 ],
 forts: [
  {id: 'desert-salt-fort', kind: 'fort', name: '盐脊关', x: 720, y: 355,
   enemyCount: 185, difficulty: 20, terrain: 'plain', levelCap: 36,
   loot: reward(3200, 340, 380, 210, 75), companies: [[26, 43], [34, 32], [35, 25]]},
  {id: 'desert-ash-fort', kind: 'fort', name: '灰炬寨', x: 1475, y: 635,
   enemyCount: 235, difficulty: 24, terrain: 'plain', levelCap: 42,
   loot: reward(4600, 415, 480, 295, 105), companies: [[32, 42], [34, 20], [36, 23], [37, 15]]}
 ],
 boss: {id: 'desert-citadel', kind: 'fort', name: '赤沙天关', boss: true, x: 1640, y: 235,
  enemyCount: 530, difficulty: 30, terrain: 'plain', levelCap: 50, flankReduction: 50,
  loot: reward(8500, 690, 880, 490, 180), companies: [[26, 26], [34, 24], [35, 15], [36, 20], [37, 15]]},
 events: [
  {id: 'desert-supply', kind: 'event', eventType: 'supply', name: '风蚀水窖', x: 390, y: 940,
   loot: reward(120, 160, 0, 30, 12)},
  {id: 'desert-cache', kind: 'event', eventType: 'cache', name: '废井藏箱', x: 1000, y: 825,
   loot: reward(180, 110, 0, 65, 30)}
 ],
 patrolOrigins: [
  {id: 'desert-patrol-salt', kind: 'patrol', sourceId: 'desert-salt-fort', name: '盐脊巡逻队', x: 675, y: 555,
   route: points([[675, 555], [750, 510], [850, 570], [890, 690]]),
   enemyCount: 100, difficulty: 15, terrain: 'plain', loot: reward(870, 130, 155, 75, 36),
   companies: [[23, 45], [34, 30], [31, 25]]},
  {id: 'desert-patrol-ash', kind: 'patrol', sourceId: 'desert-ash-fort', name: '灰炬巡逻队', x: 1370, y: 570,
   route: points([[1370, 570], [1500, 515], [1650, 590], [1670, 730]]),
   enemyCount: 135, difficulty: 18, terrain: 'plain', loot: reward(1250, 155, 210, 110, 40),
   companies: [[32, 47], [36, 31], [33, 22]]},
  {id: 'desert-patrol-gate', kind: 'patrol', sourceId: 'desert-citadel', name: '天关斥候', x: 1550, y: 380,
   route: points([[1550, 380], [1680, 390], [1700, 260], [1700, 150]]),
   enemyCount: 158, difficulty: 21, terrain: 'plain', loot: reward(1590, 185, 260, 135, 51),
   companies: [[26, 38], [34, 26], [35, 15], [37, 21]]},
  {id: 'desert-convoy', kind: 'patrol', sourceId: 'desert-citadel', name: '赤沙辎重队', x: convoyRoad[0].x, y: convoyRoad[0].y,
   convoy: {destinationId: 'desert-citadel', reduction: 70, speed: 63, pauseSeconds: 9, pauseAt: [0, 4]},
   route: [...convoyRoad, ...convoyRoad.slice(1, -1).reverse()],
   enemyCount: 142, difficulty: 18, terrain: 'plain', loot: reward(1880, 325, 240, 180, 95),
   companies: [[32, 46], [34, 24], [35, 15], [37, 15]]}
 ],
 roads: [
  {id: 'desert-convoy-road', name: '赤沙辎重道', points: convoyRoad},
  {id: 'desert-south-road', name: '南缘踏石道', points: points([[180, 865], [460, 645], [780, 810], [1000, 825], [1270, 790], [1475, 635], [1640, 235]])},
  {id: 'desert-salt-road', name: '盐脊近路', points: points([[180, 865], [460, 645], [590, 432], [720, 355]])}
 ],
 slowZones: [
  {id: 'west-dunes', x: 260, y: 270, width: 360, height: 285, factor: .68},
  {id: 'scorched-basin', x: 790, y: 335, width: 475, height: 385, factor: .60},
  {id: 'east-dunes', x: 1490, y: 755, width: 210, height: 235, factor: .68},
 ],
 obstacles: [
  {id: 'west-mesa', type: 'circle', terrain: 'rock', x: 440, y: 360, r: 87},
  {id: 'ember-ridge', type: 'rect', terrain: 'rock', x: 1030, y: 507, width: 88, height: 179},
  {id: 'east-mesa', type: 'circle', terrain: 'rock', x: 1410, y: 400, r: 68},
  {id: 'dry-mesa', type: 'circle', terrain: 'rock', x: 745, y: 992, r: 74},
 ],
 supplyLinks: [
  {from: 'desert-camp', to: 'desert-beacon-west'},
  {from: 'desert-beacon-west', to: 'desert-beacon-east', requires: 'desert-salt-fort'},
 ]
});

export const desertRegionEngine = createRegionEngine(DESERT);
export const defaultDesert = desertRegionEngine.createState;
