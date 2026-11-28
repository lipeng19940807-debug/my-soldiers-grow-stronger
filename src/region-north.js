import {createRegionEngine} from './regions/region-engine.js';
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
  legacyPatrolCount: 3,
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
export const northRegionEngine=createRegionEngine(NORTH);
export const {
  walkable:northWalkable,
  lineOfSight:northLineOfSight,
  path:northPath,
  createState:defaultNorth,
  normalizePatrols:normalizeNorthPatrols,
  connectedOutposts,
  nearestCamp:nearestNorthCamp,
  atSupply:northAtSupply,
  validate:validateNorth,
  targetFor:northTarget,
  entities:northEntities,
  step:northStep,
  advance:advanceNorthState,
  complete:northComplete,
  repairOutpost:northRepairOutpost,
  setRetreat:northSetRetreat,
  retreatPoint:northRetreatPoint,
  levelCap:northLevelCap,
}=northRegionEngine;
