/**
 * Illustrative, tuneable progression for the MVP. Node names, costs and effects
 * are prototypes, not a statement of the final game design.
 * All functions return new values and never mutate the supplied save.
 */
export const PROGRESSION_NODES = [
  { id:'craft', name:'基础工艺', direction:'common', cost:20, requires:[], description:'从简单工具开始', effects:[] },
  { id:'fire', name:'用火', direction:'common', cost:25, requires:['craft'], description:'掌握火的基本用途', effects:[] },
  { id:'ranged', name:'基础远程', direction:'common', cost:30, requires:['craft'], description:'学习远程作战的基础', effects:[] },
  { id:'metallurgy', name:'冶炼', direction:'technology', cost:40, requires:['fire','craft'], description:'用火与工具加工金属', effects:[] },
  { id:'firearms', name:'火器', direction:'technology', cost:60, requires:['metallurgy','ranged'], description:'解锁科技兵', effects:[{type:'unitUnlock',unit:4}] },
  { id:'meditation', name:'静修', direction:'cultivation', cost:35, requires:['fire'], description:'感悟修行的基础', effects:[] },
  { id:'cultivation', name:'修行', direction:'cultivation', cost:60, requires:['meditation'], description:'解锁修仙兵', effects:[{type:'unitUnlock',unit:3}] },
  { id:'runes', name:'符刻', direction:'cultivation', cost:45, requires:['meditation','metallurgy'], description:'工艺与修行的可选交叉研究', effects:[] }
];

const nodesById = new Map(PROGRESSION_NODES.map(node => [node.id,node]));
// Legacy purchases had already unlocked units; grant their prerequisites too,
// without charging again or discarding the original branch field.
const legacyNodes = {
  technology:['craft','fire','ranged','metallurgy','firearms'],
  cultivation:['craft','fire','meditation','cultivation'],
  fusion:['craft','fire','ranged','metallurgy','firearms','meditation','cultivation']
};

/** Return a non-mutating copy with progression.learned, preserving unknown fields/nodes. */
export function normalizeProgression(profile = {}) {
  const original = profile && typeof profile === 'object' ? profile : {};
  const oldProgression = original.progression && typeof original.progression === 'object' && !Array.isArray(original.progression)
    ? original.progression : {};
  const learned = Array.isArray(oldProgression.learned)
    ? oldProgression.learned : [];
  const mapped = Object.hasOwn(legacyNodes, original.branch) ? legacyNodes[original.branch] : [];
  return { ...original, progression: { ...oldProgression, learned:[...new Set([...learned,...mapped])] } };
}

/** States: unknown, learned, locked, unaffordable, available. */
export function nodeStatus(profile, id) {
  const node = nodesById.get(id);
  if (!node) return { state:'unknown', node:null, missing:[], cost:0 };
  const p = normalizeProgression(profile);
  const learned = new Set(p.progression.learned);
  const missing = node.requires.filter(req => !learned.has(req));
  const gold = Number.isSafeInteger(p.gold) && p.gold >= 0 ? p.gold : 0;
  const state = learned.has(id) ? 'learned' : missing.length ? 'locked' : gold < node.cost ? 'unaffordable' : 'available';
  return { state, node, missing, cost:node.cost };
}

/** Attempt learning atomically. Caller should persist result.profile only on success. */
export function learnNode(profile, id) {
  const p = normalizeProgression(profile);
  const status = nodeStatus(p,id);
  if (status.state !== 'available') return { ok:false, reason:status.state, profile:p, status };
  const next = { ...p, gold:p.gold-status.cost, progression:{...p.progression, learned:[...p.progression.learned,id]} };
  return { ok:true, reason:null, profile:next, status:nodeStatus(next,id) };
}

/** Unit indices match the existing UNITS array; base units remain always available. */
export function unlockedUnits(profile) {
  const learned = new Set(normalizeProgression(profile).progression.learned);
  const units = new Set([0,1,2]);
  for (const node of PROGRESSION_NODES) if (learned.has(node.id)) {
    for (const effect of node.effects) if (effect.type === 'unitUnlock') units.add(effect.unit);
  }
  return [...units].sort((a,b)=>a-b);
}

/** Aggregate declared effects without modifying the save. */
export function progressionEffects(profile) {
  const learned = new Set(normalizeProgression(profile).progression.learned);
  return PROGRESSION_NODES.filter(node => learned.has(node.id)).flatMap(node => node.effects.map(effect => ({...effect,nodeId:node.id})));
}
