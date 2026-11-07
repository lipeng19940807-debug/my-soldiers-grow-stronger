export const civilizationUnits = [
 {name:'石斧兵',role:'近战 · 破势',cost:30,hp:150,atk:32,range:43,speed:98,rate:1.12,cd:2,ability:'蓄力劈砍',requires:'S02',upgrade:0},
 {name:'石槌兵',role:'近战 · 拆工事',cost:46,hp:184,atk:42,range:48,speed:71,rate:1.75,cd:3.4,ability:'重击木掩体',requires:'S05',upgrade:0},
 {name:'石矛兵',role:'长兵 · 守阵',cost:34,hp:139,atk:26,range:47,speed:97,rate:.98,cd:2.2,ability:'长柄前刺',requires:'S06',upgrade:0},
 {name:'投矛手',role:'远程 · 有限弹药',cost:42,hp:106,atk:31,range:276,speed:88,rate:1.58,cd:3,ability:'4 支投矛，用尽后近战',requires:'S08',upgrade:1},
 {name:'投石索手',role:'远程 · 压制',cost:41,hp:90,atk:22,range:293,speed:76,rate:1.37,cd:2.6,ability:'远程抛射石弹',requires:'S10',upgrade:1},
 {name:'短弓手',role:'远程 · 平射',cost:44,hp:98,atk:19,range:301,speed:82,rate:.9,cd:2.7,ability:'快速平射',requires:'N06',upgrade:1}
];

export const civilizationMotions = [
 {kind:'axe',windup:.21,duration:.52},
 {kind:'hammer',windup:.32,duration:.72},
 {kind:'stab',windup:.13,duration:.35},
 {kind:'spear',windup:.21,duration:.5,speed:580,minFlight:.12,maxFlight:.66,arc:35},
 {kind:'throw',windup:.26,duration:.48,speed:575,minFlight:.12,maxFlight:.62,arc:58},
 {kind:'arrow',windup:.17,duration:.37,speed:980,minFlight:.1,maxFlight:.43,arc:8}
];

export const civilizationLearned = (profile) => new Set(
 Array.isArray(profile.progression?.learned) ? profile.progression.learned : []
);

export function civilizationName(nodes, type, base) {
 if (type === 0) return nodes.has('N01') ? '磨石镶棍兵' : nodes.has('S01') ? '嵌石棒勇士' : base;
 if (type === 1 && nodes.has('S01')) return '整形石弹投手';
 if (type === 8 && nodes.has('N02')) return '磨石斧兵';
 if (type === 10 && nodes.has('N01')) return '磨刃矛兵';
 return base;
}

export function civilizationStats(base, type, nodes) {
 const club = type === 0, stone = type === 1, spear = type === 10;
 const clubBonus = club ? (nodes.has('P02') ? .04 : 0) + (nodes.has('P03') ? .05 : 0) : 0;
 const rangeBonus = stone && nodes.has('P13') ? .04 : (club || spear) && nodes.has('N03') ? .05 : 0;
 return {
  hp:base.hp*(nodes.has('P15') ? 1.04 : 1),
  atk:base.atk*(1+clubBonus)+(nodes.has('N01') && (club || spear) ? 3 : nodes.has('S01') && (club || stone) ? 2 : 0),
  range:base.range*(1+rangeBonus),
  speed:base.speed*(nodes.has('P09') ? 1.04 : 1),
  rate:base.rate
 };
}

export function aimMotion(motion, type, nodes, {cover, moving, empty, first}={}) {
 if (type === 11 && empty) return {kind:'stab',windup:.13,duration:.35};
 if(!motion.speed)return motion;
 const earlySling = type === 12 && first && nodes.has('S12');
 const high = type === 1 && nodes.has('P14') && cover;
 const focused = type === 1 && nodes.has('P11') && moving;
 const lead = type === 1 && nodes.has('P12') && moving;
 const bow = type === 13;
 return {
  ...motion,
  windup:Math.max(.04,motion.windup-(earlySling ? .2 : 0)-(focused ? .03 : 0))*(bow&&nodes.has('N07') ? .9 : 1),
  speed:motion.speed*(high ? 1/1.2 : bow&&nodes.has('N08') ? .8 : (type===12&&nodes.has('S11'))||lead ? 1.1 : 1),
  minFlight:motion.minFlight*(high ? 1.2 : 1),
  maxFlight:motion.maxFlight*(high ? 1.2 : bow&&nodes.has('N08') ? 1.25 : 1),
  arc:high ? 108 : motion.arc,
  high,
  lead
 };
}
