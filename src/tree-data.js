// Authoritative catalog from approved growth-map v0.2, 2026-11-05.
export const TREE_CHAPTERS = [
  "木石扎营",
  "石阵守口",
  "青铜立寨",
  "铁器与筑基",
  "火药初燃",
  "线膛齐射",
  "蒸汽列阵",
  "电讯火力",
  "机动合围",
  "导引与灵网",
  "电磁与机巧",
  "赛博协同"
];
export const TREE_LANES = {
  "T": "科技",
  "X": "修仙",
  "B": "建筑",
  "U": "兵种"
};
export const TREE_NODES = [
  {
    "id": "T01",
    "lane": "T",
    "chapter": 0,
    "name": "石料分拣",
    "effect": "稳定获得制器石料",
    "requires": [],
    "built": [],
    "cost": {
      "gold": 12
    }
  },
  {
    "id": "T02",
    "lane": "T",
    "chapter": 0,
    "name": "燧石打制",
    "effect": "产出锋利石刃",
    "requires": [
      "T01"
    ],
    "built": [],
    "cost": {
      "gold": 18
    }
  },
  {
    "id": "T03",
    "lane": "T",
    "chapter": 0,
    "name": "木柄装配",
    "effect": "石刃可装成长柄手斧",
    "requires": [
      "T02"
    ],
    "built": [],
    "cost": {
      "gold": 26,
      "materials": 4
    }
  },
  {
    "id": "T04",
    "lane": "T",
    "chapter": 0,
    "name": "营地测距",
    "effect": "规划战场观测点",
    "requires": [
      "T01"
    ],
    "built": [],
    "cost": {
      "gold": 22,
      "materials": 5
    }
  },
  {
    "id": "T05",
    "lane": "T",
    "chapter": 0,
    "name": "绳结投索",
    "effect": "编制可更换投索",
    "requires": [
      "T02"
    ],
    "built": [],
    "cost": {
      "gold": 27,
      "materials": 4
    }
  },
  {
    "id": "T06",
    "lane": "T",
    "chapter": 0,
    "name": "标准石器",
    "effect": "工坊可批量补充石器",
    "requires": [
      "T03",
      "T05"
    ],
    "built": [],
    "cost": {
      "gold": 36,
      "materials": 7
    }
  },
  {
    "id": "X01",
    "lane": "X",
    "chapter": 0,
    "name": "听息",
    "effect": "获得稳定的初始灵息",
    "requires": [],
    "built": [],
    "cost": {
      "gold": 12
    }
  },
  {
    "id": "X02",
    "lane": "X",
    "chapter": 0,
    "name": "引气",
    "effect": "形成可维持的气息循环",
    "requires": [
      "X01"
    ],
    "built": [],
    "cost": {
      "gold": 18
    }
  },
  {
    "id": "X03",
    "lane": "X",
    "chapter": 0,
    "name": "草木辨药",
    "effect": "识别可制外敷药的灵草",
    "requires": [
      "X02"
    ],
    "built": [],
    "cost": {
      "gold": 26,
      "spirit": 4
    }
  },
  {
    "id": "X04",
    "lane": "X",
    "chapter": 0,
    "name": "聚气护身",
    "effect": "形成短时护体气层",
    "requires": [
      "X01"
    ],
    "built": [],
    "cost": {
      "gold": 22,
      "spirit": 5
    }
  },
  {
    "id": "X05",
    "lane": "X",
    "chapter": 0,
    "name": "吐纳调息",
    "effect": "脱战后加快灵息恢复",
    "requires": [
      "X02"
    ],
    "built": [],
    "cost": {
      "gold": 27,
      "spirit": 4
    }
  },
  {
    "id": "X06",
    "lane": "X",
    "chapter": 0,
    "name": "炼气入门",
    "effect": "稳定使用入门术式",
    "requires": [
      "X04",
      "X05"
    ],
    "built": [],
    "cost": {
      "gold": 36,
      "spirit": 7
    }
  },
  {
    "id": "B01",
    "lane": "B",
    "chapter": 0,
    "name": "打制工坊",
    "effect": "制作石刃和投索，提供石器兵训练位",
    "requires": [
      "T02"
    ],
    "built": [],
    "cost": {
      "gold": 26,
      "materials": 8
    }
  },
  {
    "id": "B02",
    "lane": "B",
    "chapter": 0,
    "name": "瞭望木台",
    "effect": "战前显示一个敌方增援区",
    "requires": [
      "T04"
    ],
    "built": [],
    "cost": {
      "gold": 30,
      "materials": 10
    }
  },
  {
    "id": "B03",
    "lane": "B",
    "chapter": 0,
    "name": "静修台",
    "effect": "提供引气类兵种训练位",
    "requires": [
      "X02"
    ],
    "built": [],
    "cost": {
      "gold": 34,
      "materials": 12
    }
  },
  {
    "id": "B04",
    "lane": "B",
    "chapter": 0,
    "name": "药圃",
    "effect": "制备草药并提供草药师训练位",
    "requires": [
      "X03"
    ],
    "built": [
      "B03"
    ],
    "cost": {
      "gold": 38,
      "materials": 14
    }
  },
  {
    "id": "U01",
    "lane": "U",
    "chapter": 0,
    "name": "石斧兵",
    "effect": "重劈削架势，便于队友接近",
    "requires": [
      "T03"
    ],
    "built": [
      "B01"
    ],
    "cost": {
      "gold": 19,
      "materials": 4
    }
  },
  {
    "id": "U02",
    "lane": "U",
    "chapter": 0,
    "name": "绳索投石手",
    "effect": "在盾卫后方持续远程压制",
    "requires": [
      "T05"
    ],
    "built": [
      "B01"
    ],
    "cost": {
      "gold": 22,
      "materials": 5
    }
  },
  {
    "id": "U03",
    "lane": "U",
    "chapter": 0,
    "name": "引气卫",
    "effect": "结阵时为自己撑起短时护气",
    "requires": [
      "X04"
    ],
    "built": [
      "B03"
    ],
    "cost": {
      "gold": 25,
      "spirit": 6
    }
  },
  {
    "id": "U04",
    "lane": "U",
    "chapter": 0,
    "name": "草药师",
    "effect": "在掩体后为低血队友敷药",
    "requires": [
      "X03"
    ],
    "built": [
      "B04"
    ],
    "cost": {
      "gold": 28,
      "spirit": 7
    }
  },
  {
    "id": "T07",
    "lane": "T",
    "chapter": 1,
    "name": "石料选芯",
    "effect": "降低精石刃的损耗",
    "requires": [
      "T06"
    ],
    "built": [],
    "cost": {
      "gold": 21
    }
  },
  {
    "id": "T08",
    "lane": "T",
    "chapter": 1,
    "name": "精磨石矛",
    "effect": "制作可架设的长矛",
    "requires": [
      "T07"
    ],
    "built": [],
    "cost": {
      "gold": 27
    }
  },
  {
    "id": "T09",
    "lane": "T",
    "chapter": 1,
    "name": "榫接石槌",
    "effect": "制造可拆木掩体的石槌",
    "requires": [
      "T08"
    ],
    "built": [],
    "cost": {
      "gold": 35,
      "materials": 7
    }
  },
  {
    "id": "T10",
    "lane": "T",
    "chapter": 1,
    "name": "叠石工法",
    "effect": "修筑可布置的低石墙",
    "requires": [
      "T07"
    ],
    "built": [],
    "cost": {
      "gold": 31,
      "materials": 8
    }
  },
  {
    "id": "T11",
    "lane": "T",
    "chapter": 1,
    "name": "拉弦定型",
    "effect": "制造稳定的短弓弓臂",
    "requires": [
      "T08"
    ],
    "built": [],
    "cost": {
      "gold": 36,
      "materials": 7
    }
  },
  {
    "id": "T12",
    "lane": "T",
    "chapter": 1,
    "name": "石器工序",
    "effect": "让重器与短弓共用训练规格",
    "requires": [
      "T09",
      "T11"
    ],
    "built": [],
    "cost": {
      "gold": 45,
      "materials": 10
    }
  },
  {
    "id": "X07",
    "lane": "X",
    "chapter": 1,
    "name": "气脉拓展",
    "effect": "延长术式持续时间",
    "requires": [
      "X06"
    ],
    "built": [],
    "cost": {
      "gold": 21
    }
  },
  {
    "id": "X08",
    "lane": "X",
    "chapter": 1,
    "name": "御气诀",
    "effect": "可借气托动轻型兵器",
    "requires": [
      "X07"
    ],
    "built": [],
    "cost": {
      "gold": 27
    }
  },
  {
    "id": "X09",
    "lane": "X",
    "chapter": 1,
    "name": "活络药方",
    "effect": "药剂可恢复脱战伤员",
    "requires": [
      "X08"
    ],
    "built": [],
    "cost": {
      "gold": 35,
      "spirit": 7
    }
  },
  {
    "id": "X10",
    "lane": "X",
    "chapter": 1,
    "name": "凝息护阵",
    "effect": "为相邻队友短时分担伤害",
    "requires": [
      "X07"
    ],
    "built": [],
    "cost": {
      "gold": 31,
      "spirit": 8
    }
  },
  {
    "id": "X11",
    "lane": "X",
    "chapter": 1,
    "name": "符纹入门",
    "effect": "刻写可触发的聚气符",
    "requires": [
      "X08"
    ],
    "built": [],
    "cost": {
      "gold": 36,
      "spirit": 7
    }
  },
  {
    "id": "X12",
    "lane": "X",
    "chapter": 1,
    "name": "炼气稳固",
    "effect": "获得重复出征所需的灵息储备",
    "requires": [
      "X10",
      "X11"
    ],
    "built": [],
    "cost": {
      "gold": 45,
      "spirit": 10
    }
  },
  {
    "id": "B05",
    "lane": "B",
    "chapter": 1,
    "name": "重器工棚",
    "effect": "训练石矛兵与石槌兵",
    "requires": [
      "T08"
    ],
    "built": [],
    "cost": {
      "gold": 40,
      "materials": 12
    }
  },
  {
    "id": "B06",
    "lane": "B",
    "chapter": 1,
    "name": "叠石工事",
    "effect": "战前布置低石墙，护住撤退路线",
    "requires": [
      "T10"
    ],
    "built": [],
    "cost": {
      "gold": 44,
      "materials": 14
    }
  },
  {
    "id": "B07",
    "lane": "B",
    "chapter": 1,
    "name": "弓作棚",
    "effect": "训练短弓手并供应轻箭",
    "requires": [
      "T11"
    ],
    "built": [],
    "cost": {
      "gold": 48,
      "materials": 16
    }
  },
  {
    "id": "B08",
    "lane": "B",
    "chapter": 1,
    "name": "灵符案",
    "effect": "制造聚气符，训练御气剑徒",
    "requires": [
      "X11"
    ],
    "built": [],
    "cost": {
      "gold": 52,
      "materials": 18
    }
  },
  {
    "id": "U05",
    "lane": "U",
    "chapter": 1,
    "name": "石矛兵",
    "effect": "静止架矛，抵挡正面冲锋",
    "requires": [
      "T08"
    ],
    "built": [
      "B05"
    ],
    "cost": {
      "gold": 30,
      "materials": 6
    }
  },
  {
    "id": "U06",
    "lane": "U",
    "chapter": 1,
    "name": "石槌兵",
    "effect": "优先砸毁阻路的木掩体",
    "requires": [
      "T09"
    ],
    "built": [
      "B05"
    ],
    "cost": {
      "gold": 33,
      "materials": 7
    }
  },
  {
    "id": "U07",
    "lane": "U",
    "chapter": 1,
    "name": "短弓手",
    "effect": "快速平射，适合与守阵兵配合",
    "requires": [
      "T11"
    ],
    "built": [
      "B07"
    ],
    "cost": {
      "gold": 36,
      "materials": 8
    }
  },
  {
    "id": "U08",
    "lane": "U",
    "chapter": 1,
    "name": "御气剑徒",
    "effect": "借气短冲，优先支援受压队友",
    "requires": [
      "X08",
      "X11"
    ],
    "built": [
      "B08"
    ],
    "cost": {
      "gold": 39,
      "spirit": 9
    }
  },
  {
    "id": "T13",
    "lane": "T",
    "chapter": 2,
    "name": "矿料辨识",
    "effect": "获得可熔炼的铜矿",
    "requires": [
      "T12"
    ],
    "built": [],
    "cost": {
      "gold": 30
    }
  },
  {
    "id": "T14",
    "lane": "T",
    "chapter": 2,
    "name": "铜液铸造",
    "effect": "铸造青铜武器毛坯",
    "requires": [
      "T13"
    ],
    "built": [],
    "cost": {
      "gold": 36
    }
  },
  {
    "id": "T15",
    "lane": "T",
    "chapter": 2,
    "name": "合金淬火",
    "effect": "制造抗变形的青铜剑刃",
    "requires": [
      "T14"
    ],
    "built": [],
    "cost": {
      "gold": 44,
      "materials": 10
    }
  },
  {
    "id": "T16",
    "lane": "T",
    "chapter": 2,
    "name": "盾缘包铜",
    "effect": "加强盾缘对冲击的承受力",
    "requires": [
      "T13"
    ],
    "built": [],
    "cost": {
      "gold": 40,
      "materials": 11
    }
  },
  {
    "id": "T17",
    "lane": "T",
    "chapter": 2,
    "name": "绞弦弩机",
    "effect": "制造蓄力平射机关",
    "requires": [
      "T14"
    ],
    "built": [],
    "cost": {
      "gold": 45,
      "materials": 10
    }
  },
  {
    "id": "T18",
    "lane": "T",
    "chapter": 2,
    "name": "青铜工序",
    "effect": "统一规格，解锁铁器研究前置",
    "requires": [
      "T15",
      "T17"
    ],
    "built": [],
    "cost": {
      "gold": 54,
      "materials": 13
    }
  },
  {
    "id": "X13",
    "lane": "X",
    "chapter": 2,
    "name": "灵脉巡查",
    "effect": "定位营地可用的灵脉",
    "requires": [
      "X12"
    ],
    "built": [],
    "cost": {
      "gold": 30
    }
  },
  {
    "id": "X14",
    "lane": "X",
    "chapter": 2,
    "name": "凝符",
    "effect": "可给友军施放短时护符",
    "requires": [
      "X13"
    ],
    "built": [],
    "cost": {
      "gold": 36
    }
  },
  {
    "id": "X15",
    "lane": "X",
    "chapter": 2,
    "name": "续脉",
    "effect": "治疗能附带短暂减伤",
    "requires": [
      "X14"
    ],
    "built": [],
    "cost": {
      "gold": 44,
      "spirit": 10
    }
  },
  {
    "id": "X16",
    "lane": "X",
    "chapter": 2,
    "name": "分气布阵",
    "effect": "多个阵位可以交换灵息",
    "requires": [
      "X13"
    ],
    "built": [],
    "cost": {
      "gold": 40,
      "spirit": 11
    }
  },
  {
    "id": "X17",
    "lane": "X",
    "chapter": 2,
    "name": "牵丝控符",
    "effect": "护符可远程触发",
    "requires": [
      "X14"
    ],
    "built": [],
    "cost": {
      "gold": 45,
      "spirit": 10
    }
  },
  {
    "id": "X18",
    "lane": "X",
    "chapter": 2,
    "name": "筑基准备",
    "effect": "积攒进入筑基所需的稳定灵息",
    "requires": [
      "X16",
      "X17"
    ],
    "built": [],
    "cost": {
      "gold": 54,
      "spirit": 13
    }
  },
  {
    "id": "B09",
    "lane": "B",
    "chapter": 2,
    "name": "青铜熔炉",
    "effect": "制造剑与盾的青铜部件并提供训练位",
    "requires": [
      "T14"
    ],
    "built": [],
    "cost": {
      "gold": 54,
      "materials": 16
    }
  },
  {
    "id": "B10",
    "lane": "B",
    "chapter": 2,
    "name": "铸盾台",
    "effect": "为青铜盾训练和补充盾耐久",
    "requires": [
      "T16"
    ],
    "built": [],
    "cost": {
      "gold": 58,
      "materials": 18
    }
  },
  {
    "id": "B11",
    "lane": "B",
    "chapter": 2,
    "name": "弩作坊",
    "effect": "制造重弩并训练弩手",
    "requires": [
      "T17"
    ],
    "built": [],
    "cost": {
      "gold": 62,
      "materials": 20
    }
  },
  {
    "id": "B12",
    "lane": "B",
    "chapter": 2,
    "name": "灵阵台",
    "effect": "训练护符阵师并保存阵式",
    "requires": [
      "X14"
    ],
    "built": [],
    "cost": {
      "gold": 66,
      "materials": 22
    }
  },
  {
    "id": "U09",
    "lane": "U",
    "chapter": 2,
    "name": "青铜剑士",
    "effect": "格挡后向近处敌人快速反击",
    "requires": [
      "T15"
    ],
    "built": [
      "B09"
    ],
    "cost": {
      "gold": 41,
      "materials": 8
    }
  },
  {
    "id": "U10",
    "lane": "U",
    "chapter": 2,
    "name": "青铜盾卫",
    "effect": "承担正面冲击并与低耐久盾卫换位",
    "requires": [
      "T16"
    ],
    "built": [
      "B10"
    ],
    "cost": {
      "gold": 44,
      "materials": 9
    }
  },
  {
    "id": "U11",
    "lane": "U",
    "chapter": 2,
    "name": "重弩手",
    "effect": "蓄力穿透单个护甲目标",
    "requires": [
      "T17"
    ],
    "built": [
      "B11"
    ],
    "cost": {
      "gold": 47,
      "materials": 10
    }
  },
  {
    "id": "U12",
    "lane": "U",
    "chapter": 2,
    "name": "护符阵师",
    "effect": "对撤到掩体的队友施加短时护符",
    "requires": [
      "X16"
    ],
    "built": [
      "B12"
    ],
    "cost": {
      "gold": 50,
      "spirit": 11
    }
  },
  {
    "id": "T19",
    "lane": "T",
    "chapter": 3,
    "name": "铁砂淘洗",
    "effect": "稳定获得可炼铁砂",
    "requires": [
      "T18"
    ],
    "built": [],
    "cost": {
      "gold": 39
    }
  },
  {
    "id": "T20",
    "lane": "T",
    "chapter": 3,
    "name": "叠锻铁刃",
    "effect": "打造耐用的铁刃",
    "requires": [
      "T19"
    ],
    "built": [],
    "cost": {
      "gold": 45
    }
  },
  {
    "id": "T21",
    "lane": "T",
    "chapter": 3,
    "name": "铁枪定型",
    "effect": "获得对骑冲更有效的长铁枪",
    "requires": [
      "T20"
    ],
    "built": [],
    "cost": {
      "gold": 53,
      "materials": 13
    }
  },
  {
    "id": "T22",
    "lane": "T",
    "chapter": 3,
    "name": "甲片联结",
    "effect": "制造可更换的身甲",
    "requires": [
      "T19"
    ],
    "built": [],
    "cost": {
      "gold": 49,
      "materials": 14
    }
  },
  {
    "id": "T23",
    "lane": "T",
    "chapter": 3,
    "name": "鞍具改良",
    "effect": "骑兵可维持冲锋姿态",
    "requires": [
      "T20"
    ],
    "built": [],
    "cost": {
      "gold": 54,
      "materials": 13
    }
  },
  {
    "id": "T24",
    "lane": "T",
    "chapter": 3,
    "name": "铁匠分工",
    "effect": "解锁火药工艺与批量维护",
    "requires": [
      "T21",
      "T23"
    ],
    "built": [],
    "cost": {
      "gold": 63,
      "materials": 16
    }
  },
  {
    "id": "X19",
    "lane": "X",
    "chapter": 3,
    "name": "筑基",
    "effect": "提升战斗灵息上限",
    "requires": [
      "X18"
    ],
    "built": [],
    "cost": {
      "gold": 39
    }
  },
  {
    "id": "X20",
    "lane": "X",
    "chapter": 3,
    "name": "御剑入门",
    "effect": "短距飞剑可绕过低矮掩体",
    "requires": [
      "X19"
    ],
    "built": [],
    "cost": {
      "gold": 45
    }
  },
  {
    "id": "X21",
    "lane": "X",
    "chapter": 3,
    "name": "凝气疗伤",
    "effect": "将灵息转成可分配的治疗",
    "requires": [
      "X20"
    ],
    "built": [],
    "cost": {
      "gold": 53,
      "spirit": 13
    }
  },
  {
    "id": "X22",
    "lane": "X",
    "chapter": 3,
    "name": "镇阵诀",
    "effect": "阵地抵抗首轮冲击",
    "requires": [
      "X19"
    ],
    "built": [],
    "cost": {
      "gold": 49,
      "spirit": 14
    }
  },
  {
    "id": "X23",
    "lane": "X",
    "chapter": 3,
    "name": "剑意联结",
    "effect": "为相邻飞剑锁定同一目标",
    "requires": [
      "X20"
    ],
    "built": [],
    "cost": {
      "gold": 54,
      "spirit": 13
    }
  },
  {
    "id": "X24",
    "lane": "X",
    "chapter": 3,
    "name": "筑基圆满",
    "effect": "解锁后续结丹研究",
    "requires": [
      "X22",
      "X23"
    ],
    "built": [],
    "cost": {
      "gold": 63,
      "spirit": 16
    }
  },
  {
    "id": "B13",
    "lane": "B",
    "chapter": 3,
    "name": "铁匠铺",
    "effect": "维护铁枪和身甲并提供训练位",
    "requires": [
      "T21"
    ],
    "built": [],
    "cost": {
      "gold": 68,
      "materials": 20
    }
  },
  {
    "id": "B14",
    "lane": "B",
    "chapter": 3,
    "name": "骑战马厩",
    "effect": "饲养战马并训练铁骑",
    "requires": [
      "T23"
    ],
    "built": [],
    "cost": {
      "gold": 72,
      "materials": 22
    }
  },
  {
    "id": "B15",
    "lane": "B",
    "chapter": 3,
    "name": "筑基道场",
    "effect": "提供御剑兵训练位",
    "requires": [
      "X20"
    ],
    "built": [],
    "cost": {
      "gold": 76,
      "materials": 24
    }
  },
  {
    "id": "B16",
    "lane": "B",
    "chapter": 3,
    "name": "凝气药堂",
    "effect": "提供筑基灵医训练位",
    "requires": [
      "X21"
    ],
    "built": [],
    "cost": {
      "gold": 80,
      "materials": 26
    }
  },
  {
    "id": "U13",
    "lane": "U",
    "chapter": 3,
    "name": "铁枪卫",
    "effect": "架枪中断正面冲锋并稳住防线",
    "requires": [
      "T21"
    ],
    "built": [
      "B13"
    ],
    "cost": {
      "gold": 52,
      "materials": 10
    }
  },
  {
    "id": "U14",
    "lane": "U",
    "chapter": 3,
    "name": "重甲骑兵",
    "effect": "集结后冲锋，冲过后回队重新列阵",
    "requires": [
      "T22",
      "T23"
    ],
    "built": [
      "B14"
    ],
    "cost": {
      "gold": 55,
      "materials": 11
    }
  },
  {
    "id": "U15",
    "lane": "U",
    "chapter": 3,
    "name": "御剑兵",
    "effect": "飞剑绕过低掩体后收回蓄力",
    "requires": [
      "X20"
    ],
    "built": [
      "B15"
    ],
    "cost": {
      "gold": 58,
      "spirit": 12
    }
  },
  {
    "id": "U16",
    "lane": "U",
    "chapter": 3,
    "name": "筑基灵医",
    "effect": "优先接应撤退队友并施放灵息治疗",
    "requires": [
      "X21"
    ],
    "built": [
      "B16"
    ],
    "cost": {
      "gold": 61,
      "spirit": 13
    }
  },
  {
    "id": "T25",
    "lane": "T",
    "chapter": 4,
    "name": "火硝提纯",
    "effect": "稳定制出基础火药",
    "requires": [
      "T24"
    ],
    "built": [],
    "cost": {
      "gold": 48
    }
  },
  {
    "id": "T26",
    "lane": "T",
    "chapter": 4,
    "name": "纸筒装药",
    "effect": "减少火药受潮失效",
    "requires": [
      "T25"
    ],
    "built": [],
    "cost": {
      "gold": 54
    }
  },
  {
    "id": "T27",
    "lane": "T",
    "chapter": 4,
    "name": "手铳钻膛",
    "effect": "制造短程单发火器",
    "requires": [
      "T26"
    ],
    "built": [],
    "cost": {
      "gold": 62,
      "materials": 16
    }
  },
  {
    "id": "T28",
    "lane": "T",
    "chapter": 4,
    "name": "肩托定型",
    "effect": "减小火铳射后偏移",
    "requires": [
      "T25"
    ],
    "built": [],
    "cost": {
      "gold": 58,
      "materials": 17
    }
  },
  {
    "id": "T29",
    "lane": "T",
    "chapter": 4,
    "name": "投弹引信",
    "effect": "可控制引爆延时",
    "requires": [
      "T26"
    ],
    "built": [],
    "cost": {
      "gold": 63,
      "materials": 16
    }
  },
  {
    "id": "T30",
    "lane": "T",
    "chapter": 4,
    "name": "火器工序",
    "effect": "火器训练与弹药补给采用同规格",
    "requires": [
      "T27",
      "T29"
    ],
    "built": [],
    "cost": {
      "gold": 72,
      "materials": 19
    }
  },
  {
    "id": "X25",
    "lane": "X",
    "chapter": 4,
    "name": "结丹试炼",
    "effect": "稳定进入金丹前期",
    "requires": [
      "X24"
    ],
    "built": [],
    "cost": {
      "gold": 48
    }
  },
  {
    "id": "X26",
    "lane": "X",
    "chapter": 4,
    "name": "固丹",
    "effect": "减少受击后中断施法",
    "requires": [
      "X25"
    ],
    "built": [],
    "cost": {
      "gold": 54
    }
  },
  {
    "id": "X27",
    "lane": "X",
    "chapter": 4,
    "name": "火诀引动",
    "effect": "积聚短时燃烧灵焰",
    "requires": [
      "X26"
    ],
    "built": [],
    "cost": {
      "gold": 62,
      "spirit": 16
    }
  },
  {
    "id": "X28",
    "lane": "X",
    "chapter": 4,
    "name": "金丹护体",
    "effect": "受重击时消耗灵息缓冲",
    "requires": [
      "X25"
    ],
    "built": [],
    "cost": {
      "gold": 58,
      "spirit": 17
    }
  },
  {
    "id": "X29",
    "lane": "X",
    "chapter": 4,
    "name": "焰符稳形",
    "effect": "火诀可投放到指定位置",
    "requires": [
      "X26"
    ],
    "built": [],
    "cost": {
      "gold": 63,
      "spirit": 16
    }
  },
  {
    "id": "X30",
    "lane": "X",
    "chapter": 4,
    "name": "金丹循环",
    "effect": "术式命中后返还少量灵息",
    "requires": [
      "X28",
      "X29"
    ],
    "built": [],
    "cost": {
      "gold": 72,
      "spirit": 19
    }
  },
  {
    "id": "B17",
    "lane": "B",
    "chapter": 4,
    "name": "火药工坊",
    "effect": "生产枪药并训练手铳兵",
    "requires": [
      "T27"
    ],
    "built": [],
    "cost": {
      "gold": 82,
      "materials": 24
    }
  },
  {
    "id": "B18",
    "lane": "B",
    "chapter": 4,
    "name": "投弹试场",
    "effect": "训练投弹兵并调整引爆距离",
    "requires": [
      "T29"
    ],
    "built": [],
    "cost": {
      "gold": 86,
      "materials": 26
    }
  },
  {
    "id": "B19",
    "lane": "B",
    "chapter": 4,
    "name": "丹房",
    "effect": "炼制稳丹药并提供金丹训练",
    "requires": [
      "X26"
    ],
    "built": [],
    "cost": {
      "gold": 90,
      "materials": 28
    }
  },
  {
    "id": "B20",
    "lane": "B",
    "chapter": 4,
    "name": "焰符塔",
    "effect": "储备可施放的焰符",
    "requires": [
      "X29"
    ],
    "built": [],
    "cost": {
      "gold": 94,
      "materials": 30
    }
  },
  {
    "id": "U17",
    "lane": "U",
    "chapter": 4,
    "name": "手铳兵",
    "effect": "贴近后打出高威力单发",
    "requires": [
      "T27"
    ],
    "built": [
      "B17"
    ],
    "cost": {
      "gold": 63,
      "materials": 12
    }
  },
  {
    "id": "U18",
    "lane": "U",
    "chapter": 4,
    "name": "投弹兵",
    "effect": "绕过低墙投掷小范围爆弹",
    "requires": [
      "T29"
    ],
    "built": [
      "B18"
    ],
    "cost": {
      "gold": 66,
      "materials": 13
    }
  },
  {
    "id": "U19",
    "lane": "U",
    "chapter": 4,
    "name": "金丹护卫",
    "effect": "交战前给小队承受一次重击",
    "requires": [
      "X25"
    ],
    "built": [
      "B19"
    ],
    "cost": {
      "gold": 69,
      "spirit": 14
    }
  },
  {
    "id": "U20",
    "lane": "U",
    "chapter": 4,
    "name": "焰符师",
    "effect": "在敌人密集位置布置延时灵焰",
    "requires": [
      "X27"
    ],
    "built": [
      "B20"
    ],
    "cost": {
      "gold": 72,
      "spirit": 15
    }
  },
  {
    "id": "T31",
    "lane": "T",
    "chapter": 5,
    "name": "工坊夹具",
    "effect": "改良枪炮工坊夹具，开启线膛科技路线",
    "requires": [
      "T30"
    ],
    "built": [],
    "cost": {
      "gold": 57
    }
  },
  {
    "id": "T32",
    "lane": "T",
    "chapter": 5,
    "name": "机括击发",
    "effect": "解锁机括击发，与金丹后境共鸣可缩短旗阵内线膛兵齐射间隔",
    "requires": [
      "T31"
    ],
    "built": [],
    "cost": {
      "gold": 63
    }
  },
  {
    "id": "T33",
    "lane": "T",
    "chapter": 5,
    "name": "线膛配弹",
    "effect": "校准线膛枪的射程与对静止目标的命中表现，开启线膛枪棚",
    "requires": [
      "T32"
    ],
    "built": [],
    "cost": {
      "gold": 71,
      "materials": 19
    }
  },
  {
    "id": "T34",
    "lane": "T",
    "chapter": 5,
    "name": "野炮架设",
    "effect": "改良轻炮架设，与风息导引共鸣可破坏受震目标的掩护",
    "requires": [
      "T31"
    ],
    "built": [],
    "cost": {
      "gold": 67,
      "materials": 20
    }
  },
  {
    "id": "T35",
    "lane": "T",
    "chapter": 5,
    "name": "旗号口令",
    "effect": "统一分批装填信号，开启轻炮组训练许可",
    "requires": [
      "T32"
    ],
    "built": [],
    "cost": {
      "gold": 72,
      "materials": 19
    }
  },
  {
    "id": "T36",
    "lane": "T",
    "chapter": 5,
    "name": "线膛工序",
    "effect": "完成步炮通用工序，记录线膛科技路线进度",
    "requires": [
      "T33",
      "T35"
    ],
    "built": [],
    "cost": {
      "gold": 81,
      "materials": 22
    }
  },
  {
    "id": "X31",
    "lane": "X",
    "chapter": 5,
    "name": "金丹中境",
    "effect": "开启金丹中境，解锁雷法与旗阵研究",
    "requires": [
      "X30"
    ],
    "built": [],
    "cost": {
      "gold": 57
    }
  },
  {
    "id": "X32",
    "lane": "X",
    "chapter": 5,
    "name": "引雷诀",
    "effect": "开启引雷兵，攻击可连锁传导至密集敌兵",
    "requires": [
      "X31"
    ],
    "built": [],
    "cost": {
      "gold": 63
    }
  },
  {
    "id": "X33",
    "lane": "X",
    "chapter": 5,
    "name": "风息导引",
    "effect": "导引传导与轻炮落点，可开启雷火破垒",
    "requires": [
      "X32"
    ],
    "built": [],
    "cost": {
      "gold": 71,
      "spirit": 19
    }
  },
  {
    "id": "X34",
    "lane": "X",
    "chapter": 5,
    "name": "阵旗共振",
    "effect": "开启旗阵营与旗阵卫，以移动战旗协助夺点",
    "requires": [
      "X31"
    ],
    "built": [],
    "cost": {
      "gold": 67,
      "spirit": 20
    }
  },
  {
    "id": "X35",
    "lane": "X",
    "chapter": 5,
    "name": "雷符封存",
    "effect": "完善雷符封存，与阵旗共振共同开启金丹后境",
    "requires": [
      "X32"
    ],
    "built": [],
    "cost": {
      "gold": 72,
      "spirit": 19
    }
  },
  {
    "id": "X36",
    "lane": "X",
    "chapter": 5,
    "name": "金丹后境",
    "effect": "与机括击发共鸣，旗阵内线膛兵齐射间隔缩短",
    "requires": [
      "X34",
      "X35"
    ],
    "built": [],
    "cost": {
      "gold": 81,
      "spirit": 22
    }
  },
  {
    "id": "B21",
    "lane": "B",
    "chapter": 5,
    "name": "线膛枪棚",
    "effect": "提供线膛兵训练许可",
    "requires": [
      "T33"
    ],
    "built": [],
    "cost": {
      "gold": 96,
      "materials": 28
    }
  },
  {
    "id": "B22",
    "lane": "B",
    "chapter": 5,
    "name": "野炮工场",
    "effect": "提供轻炮组训练许可",
    "requires": [
      "T34"
    ],
    "built": [],
    "cost": {
      "gold": 100,
      "materials": 30
    }
  },
  {
    "id": "B23",
    "lane": "B",
    "chapter": 5,
    "name": "雷符台",
    "effect": "提供引雷兵训练许可",
    "requires": [
      "X32"
    ],
    "built": [],
    "cost": {
      "gold": 104,
      "materials": 32
    }
  },
  {
    "id": "B24",
    "lane": "B",
    "chapter": 5,
    "name": "旗阵营",
    "effect": "提供旗阵卫训练许可",
    "requires": [
      "X34"
    ],
    "built": [],
    "cost": {
      "gold": 108,
      "materials": 34
    }
  },
  {
    "id": "U21",
    "lane": "U",
    "chapter": 5,
    "name": "线膛兵",
    "effect": "远程齐射对护盾和静止目标有伤害优势",
    "requires": [
      "T33"
    ],
    "built": [
      "B21"
    ],
    "cost": {
      "gold": 74,
      "materials": 14
    }
  },
  {
    "id": "U22",
    "lane": "U",
    "chapter": 5,
    "name": "轻炮组",
    "effect": "架设后以高弧轻炮破坏工事并击退轻兵",
    "requires": [
      "T34",
      "T35"
    ],
    "built": [
      "B22"
    ],
    "cost": {
      "gold": 77,
      "materials": 15
    }
  },
  {
    "id": "U23",
    "lane": "U",
    "chapter": 5,
    "name": "引雷兵",
    "effect": "雷击向 85 范围内最多两名相邻敌人传导",
    "requires": [
      "X32"
    ],
    "built": [
      "B23"
    ],
    "cost": {
      "gold": 80,
      "spirit": 16
    }
  },
  {
    "id": "U24",
    "lane": "U",
    "chapter": 5,
    "name": "旗阵卫",
    "effect": "110 范围内友军减轻硬直并加快夺旗",
    "requires": [
      "X34"
    ],
    "built": [
      "B24"
    ],
    "cost": {
      "gold": 83,
      "spirit": 17
    }
  },
  {
    "id": "T37",
    "lane": "T",
    "chapter": 6,
    "name": "汽缸密封",
    "effect": "降低蒸汽装置失压",
    "requires": [
      "T36"
    ],
    "built": [],
    "cost": {
      "gold": 66
    }
  },
  {
    "id": "T38",
    "lane": "T",
    "chapter": 6,
    "name": "旋转传动",
    "effect": "驱动重复装填结构",
    "requires": [
      "T37"
    ],
    "built": [],
    "cost": {
      "gold": 72
    }
  },
  {
    "id": "T39",
    "lane": "T",
    "chapter": 6,
    "name": "后装枪机",
    "effect": "在低姿态完成重新装填",
    "requires": [
      "T38"
    ],
    "built": [],
    "cost": {
      "gold": 80,
      "materials": 22
    }
  },
  {
    "id": "T40",
    "lane": "T",
    "chapter": 6,
    "name": "装甲铆接",
    "effect": "装甲车承担正面冲击",
    "requires": [
      "T37"
    ],
    "built": [],
    "cost": {
      "gold": 76,
      "materials": 23
    }
  },
  {
    "id": "T41",
    "lane": "T",
    "chapter": 6,
    "name": "轨道运补",
    "effect": "提升前线机械补给速度",
    "requires": [
      "T38"
    ],
    "built": [],
    "cost": {
      "gold": 81,
      "materials": 22
    }
  },
  {
    "id": "T42",
    "lane": "T",
    "chapter": 6,
    "name": "工场标准",
    "effect": "降低维修等待并开启电气研究",
    "requires": [
      "T39",
      "T41"
    ],
    "built": [],
    "cost": {
      "gold": 90,
      "materials": 25
    }
  },
  {
    "id": "X37",
    "lane": "X",
    "chapter": 6,
    "name": "元婴引神",
    "effect": "灵体可短距分离侦察",
    "requires": [
      "X36"
    ],
    "built": [],
    "cost": {
      "gold": 66
    }
  },
  {
    "id": "X38",
    "lane": "X",
    "chapter": 6,
    "name": "归窍",
    "effect": "降低远离本体后的灵息损耗",
    "requires": [
      "X37"
    ],
    "built": [],
    "cost": {
      "gold": 72
    }
  },
  {
    "id": "X39",
    "lane": "X",
    "chapter": 6,
    "name": "御风步",
    "effect": "短时加速通过危险地带",
    "requires": [
      "X38"
    ],
    "built": [],
    "cost": {
      "gold": 80,
      "spirit": 22
    }
  },
  {
    "id": "X40",
    "lane": "X",
    "chapter": 6,
    "name": "镇魂印",
    "effect": "抵消一次强控制",
    "requires": [
      "X37"
    ],
    "built": [],
    "cost": {
      "gold": 76,
      "spirit": 23
    }
  },
  {
    "id": "X41",
    "lane": "X",
    "chapter": 6,
    "name": "灵体分工",
    "effect": "灵体可协助术式校准",
    "requires": [
      "X38"
    ],
    "built": [],
    "cost": {
      "gold": 81,
      "spirit": 22
    }
  },
  {
    "id": "X42",
    "lane": "X",
    "chapter": 6,
    "name": "元婴初成",
    "effect": "建立稳定灵体出征条件",
    "requires": [
      "X40",
      "X41"
    ],
    "built": [],
    "cost": {
      "gold": 90,
      "spirit": 25
    }
  },
  {
    "id": "B25",
    "lane": "B",
    "chapter": 6,
    "name": "蒸汽装配间",
    "effect": "训练后装枪兵并制造机械",
    "requires": [
      "T39"
    ],
    "built": [],
    "cost": {
      "gold": 110,
      "materials": 32
    }
  },
  {
    "id": "B26",
    "lane": "B",
    "chapter": 6,
    "name": "装甲工棚",
    "effect": "修理蒸汽装甲车",
    "requires": [
      "T41"
    ],
    "built": [],
    "cost": {
      "gold": 114,
      "materials": 34
    }
  },
  {
    "id": "B27",
    "lane": "B",
    "chapter": 6,
    "name": "御风亭",
    "effect": "训练灵体斥候",
    "requires": [
      "X39"
    ],
    "built": [],
    "cost": {
      "gold": 118,
      "materials": 36
    }
  },
  {
    "id": "B28",
    "lane": "B",
    "chapter": 6,
    "name": "归窍坛",
    "effect": "恢复灵体并训练镇魂使",
    "requires": [
      "X38",
      "X40"
    ],
    "built": [],
    "cost": {
      "gold": 122,
      "materials": 38
    }
  },
  {
    "id": "U25",
    "lane": "U",
    "chapter": 6,
    "name": "后装枪兵",
    "effect": "撤到掩体时完成装填",
    "requires": [
      "T39"
    ],
    "built": [
      "B25"
    ],
    "cost": {
      "gold": 85,
      "materials": 16
    }
  },
  {
    "id": "U26",
    "lane": "U",
    "chapter": 6,
    "name": "蒸汽装甲车",
    "effect": "正面吸收火力，为步兵留出侧翼",
    "requires": [
      "T40"
    ],
    "built": [
      "B26"
    ],
    "cost": {
      "gold": 88,
      "materials": 17
    }
  },
  {
    "id": "U27",
    "lane": "U",
    "chapter": 6,
    "name": "灵体斥候",
    "effect": "短暂显露遮挡后的敌人",
    "requires": [
      "X39"
    ],
    "built": [
      "B27"
    ],
    "cost": {
      "gold": 91,
      "spirit": 18
    }
  },
  {
    "id": "U28",
    "lane": "U",
    "chapter": 6,
    "name": "镇魂使",
    "effect": "保护身边队友免受一次控制",
    "requires": [
      "X40"
    ],
    "built": [
      "B28"
    ],
    "cost": {
      "gold": 94,
      "spirit": 19
    }
  },
  {
    "id": "T43",
    "lane": "T",
    "chapter": 7,
    "name": "蓄电池组",
    "effect": "给战场终端独立供电",
    "requires": [
      "T42"
    ],
    "built": [],
    "cost": {
      "gold": 75
    }
  },
  {
    "id": "T44",
    "lane": "T",
    "chapter": 7,
    "name": "无线电联络",
    "effect": "把标点传给后排兵",
    "requires": [
      "T43"
    ],
    "built": [],
    "cost": {
      "gold": 81
    }
  },
  {
    "id": "T45",
    "lane": "T",
    "chapter": 7,
    "name": "机枪供弹",
    "effect": "延长压制射击时间",
    "requires": [
      "T44"
    ],
    "built": [],
    "cost": {
      "gold": 89,
      "materials": 25
    }
  },
  {
    "id": "T46",
    "lane": "T",
    "chapter": 7,
    "name": "迫击炮校射",
    "effect": "提高第二发曲射命中",
    "requires": [
      "T43"
    ],
    "built": [],
    "cost": {
      "gold": 85,
      "materials": 26
    }
  },
  {
    "id": "T47",
    "lane": "T",
    "chapter": 7,
    "name": "标准电台",
    "effect": "多个队伍共享侦察信息",
    "requires": [
      "T44"
    ],
    "built": [],
    "cost": {
      "gold": 90,
      "materials": 25
    }
  },
  {
    "id": "T48",
    "lane": "T",
    "chapter": 7,
    "name": "电讯调度",
    "effect": "允许炮兵与步兵连续执行协同指令",
    "requires": [
      "T45",
      "T47"
    ],
    "built": [],
    "cost": {
      "gold": 99,
      "materials": 28
    }
  },
  {
    "id": "X43",
    "lane": "X",
    "chapter": 7,
    "name": "元婴稳境",
    "effect": "提高灵体脱战恢复速度",
    "requires": [
      "X42"
    ],
    "built": [],
    "cost": {
      "gold": 75
    }
  },
  {
    "id": "X44",
    "lane": "X",
    "chapter": 7,
    "name": "灵识标记",
    "effect": "为队友标出优先攻击目标",
    "requires": [
      "X43"
    ],
    "built": [],
    "cost": {
      "gold": 81
    }
  },
  {
    "id": "X45",
    "lane": "X",
    "chapter": 7,
    "name": "护心真诀",
    "effect": "减少连续射击造成的惊退",
    "requires": [
      "X44"
    ],
    "built": [],
    "cost": {
      "gold": 89,
      "spirit": 25
    }
  },
  {
    "id": "X46",
    "lane": "X",
    "chapter": 7,
    "name": "回魂术",
    "effect": "快速接应撤出的伤员",
    "requires": [
      "X43"
    ],
    "built": [],
    "cost": {
      "gold": 85,
      "spirit": 26
    }
  },
  {
    "id": "X47",
    "lane": "X",
    "chapter": 7,
    "name": "阵心定位",
    "effect": "给多阵位下达共同目标",
    "requires": [
      "X44"
    ],
    "built": [],
    "cost": {
      "gold": 90,
      "spirit": 25
    }
  },
  {
    "id": "X48",
    "lane": "X",
    "chapter": 7,
    "name": "元婴后境",
    "effect": "可并行维持两项轻术式",
    "requires": [
      "X46",
      "X47"
    ],
    "built": [],
    "cost": {
      "gold": 99,
      "spirit": 28
    }
  },
  {
    "id": "B29",
    "lane": "B",
    "chapter": 7,
    "name": "无线电塔",
    "effect": "下达集火标点并开通通信训练",
    "requires": [
      "T44"
    ],
    "built": [],
    "cost": {
      "gold": 124,
      "materials": 36
    }
  },
  {
    "id": "B30",
    "lane": "B",
    "chapter": 7,
    "name": "重火力营",
    "effect": "训练机枪组和迫击炮组",
    "requires": [
      "T44"
    ],
    "built": [],
    "cost": {
      "gold": 128,
      "materials": 38
    }
  },
  {
    "id": "B31",
    "lane": "B",
    "chapter": 7,
    "name": "灵识镜台",
    "effect": "接收和显示灵识标记",
    "requires": [
      "X44"
    ],
    "built": [],
    "cost": {
      "gold": 132,
      "materials": 40
    }
  },
  {
    "id": "B32",
    "lane": "B",
    "chapter": 7,
    "name": "回魂药院",
    "effect": "训练回魂灵医",
    "requires": [
      "X46"
    ],
    "built": [],
    "cost": {
      "gold": 136,
      "materials": 42
    }
  },
  {
    "id": "U29",
    "lane": "U",
    "chapter": 7,
    "name": "机枪组",
    "effect": "架枪后持续封锁狭窄通道",
    "requires": [
      "T45"
    ],
    "built": [
      "B30"
    ],
    "cost": {
      "gold": 96,
      "materials": 18
    }
  },
  {
    "id": "U30",
    "lane": "U",
    "chapter": 7,
    "name": "迫击炮组",
    "effect": "按标点曲射掩体后方",
    "requires": [
      "T46"
    ],
    "built": [
      "B30"
    ],
    "cost": {
      "gold": 99,
      "materials": 19
    }
  },
  {
    "id": "U31",
    "lane": "U",
    "chapter": 7,
    "name": "灵识使",
    "effect": "为多支队伍标记敌方薄弱点",
    "requires": [
      "X44"
    ],
    "built": [
      "B31"
    ],
    "cost": {
      "gold": 102,
      "spirit": 20
    }
  },
  {
    "id": "U32",
    "lane": "U",
    "chapter": 7,
    "name": "回魂灵医",
    "effect": "在安全处快速接回低血队友",
    "requires": [
      "X46"
    ],
    "built": [
      "B32"
    ],
    "cost": {
      "gold": 105,
      "spirit": 21
    }
  },
  {
    "id": "T49",
    "lane": "T",
    "chapter": 8,
    "name": "发动机轻量化",
    "effect": "提高车辆加速与转向",
    "requires": [
      "T48"
    ],
    "built": [],
    "cost": {
      "gold": 84
    }
  },
  {
    "id": "T50",
    "lane": "T",
    "chapter": 8,
    "name": "装甲斜面",
    "effect": "降低正面贯穿",
    "requires": [
      "T49"
    ],
    "built": [],
    "cost": {
      "gold": 90
    }
  },
  {
    "id": "T51",
    "lane": "T",
    "chapter": 8,
    "name": "机炮稳瞄",
    "effect": "移动射击时保持准度",
    "requires": [
      "T50"
    ],
    "built": [],
    "cost": {
      "gold": 98,
      "materials": 28
    }
  },
  {
    "id": "T52",
    "lane": "T",
    "chapter": 8,
    "name": "机动指挥",
    "effect": "下达两翼同时推进指令",
    "requires": [
      "T49"
    ],
    "built": [],
    "cost": {
      "gold": 94,
      "materials": 29
    }
  },
  {
    "id": "T53",
    "lane": "T",
    "chapter": 8,
    "name": "烟幕发射",
    "effect": "遮蔽一小段撤离路径",
    "requires": [
      "T50"
    ],
    "built": [],
    "cost": {
      "gold": 99,
      "materials": 28
    }
  },
  {
    "id": "T54",
    "lane": "T",
    "chapter": 8,
    "name": "合成编制",
    "effect": "将车辆、火力和侦察组成协同编队",
    "requires": [
      "T51",
      "T53"
    ],
    "built": [],
    "cost": {
      "gold": 108,
      "materials": 31
    }
  },
  {
    "id": "X49",
    "lane": "X",
    "chapter": 8,
    "name": "化神感应",
    "effect": "扩大队友感知共享范围",
    "requires": [
      "X48"
    ],
    "built": [],
    "cost": {
      "gold": 84
    }
  },
  {
    "id": "X50",
    "lane": "X",
    "chapter": 8,
    "name": "风壁术",
    "effect": "短时偏转远程投射",
    "requires": [
      "X49"
    ],
    "built": [],
    "cost": {
      "gold": 90
    }
  },
  {
    "id": "X51",
    "lane": "X",
    "chapter": 8,
    "name": "移形",
    "effect": "短距离转移到友方阵位",
    "requires": [
      "X50"
    ],
    "built": [],
    "cost": {
      "gold": 98,
      "spirit": 28
    }
  },
  {
    "id": "X52",
    "lane": "X",
    "chapter": 8,
    "name": "共鸣脉络",
    "effect": "移动队友可共享临时护盾",
    "requires": [
      "X49"
    ],
    "built": [],
    "cost": {
      "gold": 94,
      "spirit": 29
    }
  },
  {
    "id": "X53",
    "lane": "X",
    "chapter": 8,
    "name": "化影巡阵",
    "effect": "留下会吸引一次攻击的残影",
    "requires": [
      "X50"
    ],
    "built": [],
    "cost": {
      "gold": 99,
      "spirit": 28
    }
  },
  {
    "id": "X54",
    "lane": "X",
    "chapter": 8,
    "name": "化神初成",
    "effect": "多小队维持协同术式",
    "requires": [
      "X52",
      "X53"
    ],
    "built": [],
    "cost": {
      "gold": 108,
      "spirit": 31
    }
  },
  {
    "id": "B33",
    "lane": "B",
    "chapter": 8,
    "name": "机动修造厂",
    "effect": "修理轻甲车并训练机动组",
    "requires": [
      "T49",
      "T51"
    ],
    "built": [],
    "cost": {
      "gold": 138,
      "materials": 40
    }
  },
  {
    "id": "B34",
    "lane": "B",
    "chapter": 8,
    "name": "战术指挥所",
    "effect": "分配进攻及撤离路线",
    "requires": [
      "T52"
    ],
    "built": [],
    "cost": {
      "gold": 142,
      "materials": 42
    }
  },
  {
    "id": "B35",
    "lane": "B",
    "chapter": 8,
    "name": "风壁阵台",
    "effect": "提供风壁术士训练位",
    "requires": [
      "X50"
    ],
    "built": [],
    "cost": {
      "gold": 146,
      "materials": 44
    }
  },
  {
    "id": "B36",
    "lane": "B",
    "chapter": 8,
    "name": "移形门",
    "effect": "连接两个安全集合点",
    "requires": [
      "X51"
    ],
    "built": [],
    "cost": {
      "gold": 150,
      "materials": 46
    }
  },
  {
    "id": "U33",
    "lane": "U",
    "chapter": 8,
    "name": "轻甲突击车",
    "effect": "机动到侧面短时输出机炮",
    "requires": [
      "T51"
    ],
    "built": [
      "B33"
    ],
    "cost": {
      "gold": 107,
      "materials": 20
    }
  },
  {
    "id": "U34",
    "lane": "U",
    "chapter": 8,
    "name": "烟幕工兵",
    "effect": "在撤退路径上投放烟幕",
    "requires": [
      "T53"
    ],
    "built": [
      "B34"
    ],
    "cost": {
      "gold": 110,
      "materials": 21
    }
  },
  {
    "id": "U35",
    "lane": "U",
    "chapter": 8,
    "name": "风壁术士",
    "effect": "压低撤退时所受远程伤害",
    "requires": [
      "X50"
    ],
    "built": [
      "B35"
    ],
    "cost": {
      "gold": 113,
      "spirit": 22
    }
  },
  {
    "id": "U36",
    "lane": "U",
    "chapter": 8,
    "name": "移形卫",
    "effect": "接应被围队友到安全阵位",
    "requires": [
      "X51"
    ],
    "built": [
      "B36"
    ],
    "cost": {
      "gold": 116,
      "spirit": 23
    }
  },
  {
    "id": "T55",
    "lane": "T",
    "chapter": 9,
    "name": "传感器阵列",
    "effect": "同时发现多个移动目标",
    "requires": [
      "T54"
    ],
    "built": [],
    "cost": {
      "gold": 93
    }
  },
  {
    "id": "T56",
    "lane": "T",
    "chapter": 9,
    "name": "导引协议",
    "effect": "给火力标出预测位置",
    "requires": [
      "T55"
    ],
    "built": [],
    "cost": {
      "gold": 99
    }
  },
  {
    "id": "T57",
    "lane": "T",
    "chapter": 9,
    "name": "遥控链路",
    "effect": "允许小队操控远程装备",
    "requires": [
      "T56"
    ],
    "built": [],
    "cost": {
      "gold": 107,
      "materials": 31
    }
  },
  {
    "id": "T58",
    "lane": "T",
    "chapter": 9,
    "name": "拦截雷达",
    "effect": "提示可拦截的来弹",
    "requires": [
      "T55"
    ],
    "built": [],
    "cost": {
      "gold": 103,
      "materials": 32
    }
  },
  {
    "id": "T59",
    "lane": "T",
    "chapter": 9,
    "name": "装配模块",
    "effect": "战前交换传感与打击装备",
    "requires": [
      "T56"
    ],
    "built": [],
    "cost": {
      "gold": 108,
      "materials": 31
    }
  },
  {
    "id": "T60",
    "lane": "T",
    "chapter": 9,
    "name": "导引调度",
    "effect": "按威胁分配自动追踪目标",
    "requires": [
      "T57",
      "T59"
    ],
    "built": [],
    "cost": {
      "gold": 117,
      "materials": 34
    }
  },
  {
    "id": "X55",
    "lane": "X",
    "chapter": 9,
    "name": "化神中境",
    "effect": "延长跨队术式连接",
    "requires": [
      "X54"
    ],
    "built": [],
    "cost": {
      "gold": 93
    }
  },
  {
    "id": "X56",
    "lane": "X",
    "chapter": 9,
    "name": "灵网节点",
    "effect": "让多个阵眼转发标记",
    "requires": [
      "X55"
    ],
    "built": [],
    "cost": {
      "gold": 99
    }
  },
  {
    "id": "X57",
    "lane": "X",
    "chapter": 9,
    "name": "感知借位",
    "effect": "借队友视野观察掩体侧面",
    "requires": [
      "X56"
    ],
    "built": [],
    "cost": {
      "gold": 107,
      "spirit": 31
    }
  },
  {
    "id": "X58",
    "lane": "X",
    "chapter": 9,
    "name": "定神护网",
    "effect": "减少干扰导致的失联",
    "requires": [
      "X55"
    ],
    "built": [],
    "cost": {
      "gold": 103,
      "spirit": 32
    }
  },
  {
    "id": "X59",
    "lane": "X",
    "chapter": 9,
    "name": "联符追迹",
    "effect": "术式持续跟随已标记目标",
    "requires": [
      "X56"
    ],
    "built": [],
    "cost": {
      "gold": 108,
      "spirit": 31
    }
  },
  {
    "id": "X60",
    "lane": "X",
    "chapter": 9,
    "name": "化神后境",
    "effect": "允许阵网失去节点后重组",
    "requires": [
      "X58",
      "X59"
    ],
    "built": [],
    "cost": {
      "gold": 117,
      "spirit": 34
    }
  },
  {
    "id": "B37",
    "lane": "B",
    "chapter": 9,
    "name": "导引控制站",
    "effect": "训练导引火力兵并分配标记",
    "requires": [
      "T56"
    ],
    "built": [],
    "cost": {
      "gold": 152,
      "materials": 44
    }
  },
  {
    "id": "B38",
    "lane": "B",
    "chapter": 9,
    "name": "遥控库",
    "effect": "训练地面无人装备操作手",
    "requires": [
      "T57"
    ],
    "built": [],
    "cost": {
      "gold": 156,
      "materials": 46
    }
  },
  {
    "id": "B39",
    "lane": "B",
    "chapter": 9,
    "name": "灵网阵眼",
    "effect": "转发灵识标记并训练联阵师",
    "requires": [
      "X56"
    ],
    "built": [],
    "cost": {
      "gold": 160,
      "materials": 48
    }
  },
  {
    "id": "B40",
    "lane": "B",
    "chapter": 9,
    "name": "定神台",
    "effect": "训练护网兵并抵消局部干扰",
    "requires": [
      "X58"
    ],
    "built": [],
    "cost": {
      "gold": 164,
      "materials": 50
    }
  },
  {
    "id": "U37",
    "lane": "U",
    "chapter": 9,
    "name": "导引火力兵",
    "effect": "优先攻击标记后移动的目标",
    "requires": [
      "T56"
    ],
    "built": [
      "B37"
    ],
    "cost": {
      "gold": 118,
      "materials": 22
    }
  },
  {
    "id": "U38",
    "lane": "U",
    "chapter": 9,
    "name": "遥控斥候",
    "effect": "用地面无人装备绕过重火力",
    "requires": [
      "T57"
    ],
    "built": [
      "B38"
    ],
    "cost": {
      "gold": 121,
      "materials": 23
    }
  },
  {
    "id": "U39",
    "lane": "U",
    "chapter": 9,
    "name": "联阵师",
    "effect": "让离散友队共享优先目标",
    "requires": [
      "X56"
    ],
    "built": [
      "B39"
    ],
    "cost": {
      "gold": 124,
      "spirit": 24
    }
  },
  {
    "id": "U40",
    "lane": "U",
    "chapter": 9,
    "name": "护网兵",
    "effect": "保护阵网和队友免受一次干扰",
    "requires": [
      "X58"
    ],
    "built": [
      "B40"
    ],
    "cost": {
      "gold": 127,
      "spirit": 25
    }
  },
  {
    "id": "T61",
    "lane": "T",
    "chapter": 10,
    "name": "脉冲电源",
    "effect": "为短时高能装备储备电力",
    "requires": [
      "T60"
    ],
    "built": [],
    "cost": {
      "gold": 102
    }
  },
  {
    "id": "T62",
    "lane": "T",
    "chapter": 10,
    "name": "线圈阵列",
    "effect": "电磁加速重型弹丸",
    "requires": [
      "T61"
    ],
    "built": [],
    "cost": {
      "gold": 108
    }
  },
  {
    "id": "T63",
    "lane": "T",
    "chapter": 10,
    "name": "外骨骼助力",
    "effect": "提高重兵负载与稳定性",
    "requires": [
      "T62"
    ],
    "built": [],
    "cost": {
      "gold": 116,
      "materials": 34
    }
  },
  {
    "id": "T64",
    "lane": "T",
    "chapter": 10,
    "name": "场控干扰",
    "effect": "短时关闭目标自动追踪",
    "requires": [
      "T61"
    ],
    "built": [],
    "cost": {
      "gold": 112,
      "materials": 35
    }
  },
  {
    "id": "T65",
    "lane": "T",
    "chapter": 10,
    "name": "远程维护",
    "effect": "友军可在后方修复机械",
    "requires": [
      "T62"
    ],
    "built": [],
    "cost": {
      "gold": 117,
      "materials": 34
    }
  },
  {
    "id": "T66",
    "lane": "T",
    "chapter": 10,
    "name": "电磁工序",
    "effect": "统一高能装备与备用电源",
    "requires": [
      "T63",
      "T65"
    ],
    "built": [],
    "cost": {
      "gold": 126,
      "materials": 37
    }
  },
  {
    "id": "X61",
    "lane": "X",
    "chapter": 10,
    "name": "返虚观测",
    "effect": "感知远处灵力扰动",
    "requires": [
      "X60"
    ],
    "built": [],
    "cost": {
      "gold": 102
    }
  },
  {
    "id": "X62",
    "lane": "X",
    "chapter": 10,
    "name": "虚步护体",
    "effect": "短时穿越低危火力带",
    "requires": [
      "X61"
    ],
    "built": [],
    "cost": {
      "gold": 108
    }
  },
  {
    "id": "X63",
    "lane": "X",
    "chapter": 10,
    "name": "凝空障",
    "effect": "在指定区域形成短时屏障",
    "requires": [
      "X62"
    ],
    "built": [],
    "cost": {
      "gold": 116,
      "spirit": 34
    }
  },
  {
    "id": "X64",
    "lane": "X",
    "chapter": 10,
    "name": "借阵回流",
    "effect": "阵地可返还释放术式消耗",
    "requires": [
      "X61"
    ],
    "built": [],
    "cost": {
      "gold": 112,
      "spirit": 35
    }
  },
  {
    "id": "X65",
    "lane": "X",
    "chapter": 10,
    "name": "合符械构",
    "effect": "灵符可驱动机巧装备",
    "requires": [
      "X62"
    ],
    "built": [],
    "cost": {
      "gold": 117,
      "spirit": 34
    }
  },
  {
    "id": "X66",
    "lane": "X",
    "chapter": 10,
    "name": "返虚稳境",
    "effect": "支持灵符与机械长时联动",
    "requires": [
      "X64",
      "X65"
    ],
    "built": [],
    "cost": {
      "gold": 126,
      "spirit": 37
    }
  },
  {
    "id": "B41",
    "lane": "B",
    "chapter": 10,
    "name": "线圈工厂",
    "effect": "制造电磁武器并训练重火力兵",
    "requires": [
      "T62"
    ],
    "built": [],
    "cost": {
      "gold": 166,
      "materials": 48
    }
  },
  {
    "id": "B42",
    "lane": "B",
    "chapter": 10,
    "name": "外骨骼维修台",
    "effect": "整备重型外骨骼",
    "requires": [
      "T63"
    ],
    "built": [],
    "cost": {
      "gold": 170,
      "materials": 50
    }
  },
  {
    "id": "B43",
    "lane": "B",
    "chapter": 10,
    "name": "凝空阵室",
    "effect": "训练凝空术士",
    "requires": [
      "X63"
    ],
    "built": [],
    "cost": {
      "gold": 174,
      "materials": 52
    }
  },
  {
    "id": "B44",
    "lane": "B",
    "chapter": 10,
    "name": "符械联合台",
    "effect": "训练符械兵并维护灵符装备",
    "requires": [
      "X65",
      "T66"
    ],
    "built": [],
    "cost": {
      "gold": 178,
      "materials": 54
    }
  },
  {
    "id": "U41",
    "lane": "U",
    "chapter": 10,
    "name": "电磁枪兵",
    "effect": "蓄能后穿过一段低掩体",
    "requires": [
      "T62"
    ],
    "built": [
      "B41"
    ],
    "cost": {
      "gold": 129,
      "materials": 24
    }
  },
  {
    "id": "U42",
    "lane": "U",
    "chapter": 10,
    "name": "外骨骼盾兵",
    "effect": "护阵时抵抗重火力",
    "requires": [
      "T63"
    ],
    "built": [
      "B42"
    ],
    "cost": {
      "gold": 132,
      "materials": 25
    }
  },
  {
    "id": "U43",
    "lane": "U",
    "chapter": 10,
    "name": "凝空术士",
    "effect": "为撤退小队设置短时屏障",
    "requires": [
      "X63"
    ],
    "built": [
      "B43"
    ],
    "cost": {
      "gold": 135,
      "spirit": 26
    }
  },
  {
    "id": "U44",
    "lane": "U",
    "chapter": 10,
    "name": "符械机巧兵",
    "effect": "在阵眼附近提高机械续航",
    "requires": [
      "X65",
      "T66"
    ],
    "built": [
      "B44"
    ],
    "cost": {
      "gold": 138,
      "spirit": 27
    }
  },
  {
    "id": "T67",
    "lane": "T",
    "chapter": 11,
    "name": "战场数据链",
    "effect": "同步小队状态和已发现目标",
    "requires": [
      "T66"
    ],
    "built": [],
    "cost": {
      "gold": 111
    }
  },
  {
    "id": "T68",
    "lane": "T",
    "chapter": 11,
    "name": "边缘算力",
    "effect": "降低无人装备响应延迟",
    "requires": [
      "T67"
    ],
    "built": [],
    "cost": {
      "gold": 117
    }
  },
  {
    "id": "T69",
    "lane": "T",
    "chapter": 11,
    "name": "自主编组",
    "effect": "脱离指挥范围后继续协同",
    "requires": [
      "T68"
    ],
    "built": [],
    "cost": {
      "gold": 125,
      "materials": 37
    }
  },
  {
    "id": "T70",
    "lane": "T",
    "chapter": 11,
    "name": "协同护网",
    "effect": "自动优先保护低血队友",
    "requires": [
      "T67"
    ],
    "built": [],
    "cost": {
      "gold": 121,
      "materials": 38
    }
  },
  {
    "id": "T71",
    "lane": "T",
    "chapter": 11,
    "name": "分布补给",
    "effect": "就近调配阵地补给",
    "requires": [
      "T68"
    ],
    "built": [],
    "cost": {
      "gold": 126,
      "materials": 37
    }
  },
  {
    "id": "T72",
    "lane": "T",
    "chapter": 11,
    "name": "赛博战术网",
    "effect": "整合侦察、护阵和打击",
    "requires": [
      "T69",
      "T71"
    ],
    "built": [],
    "cost": {
      "gold": 135,
      "materials": 40
    }
  },
  {
    "id": "X67",
    "lane": "X",
    "chapter": 11,
    "name": "返虚合域",
    "effect": "将多阵位连成共享领域",
    "requires": [
      "X66"
    ],
    "built": [],
    "cost": {
      "gold": 111
    }
  },
  {
    "id": "X68",
    "lane": "X",
    "chapter": 11,
    "name": "灵息译码",
    "effect": "让指挥链读取阵眼状态",
    "requires": [
      "X67"
    ],
    "built": [],
    "cost": {
      "gold": 117
    }
  },
  {
    "id": "X69",
    "lane": "X",
    "chapter": 11,
    "name": "合域续命",
    "effect": "为撤离的友队持续续航",
    "requires": [
      "X68"
    ],
    "built": [],
    "cost": {
      "gold": 125,
      "spirit": 37
    }
  },
  {
    "id": "X70",
    "lane": "X",
    "chapter": 11,
    "name": "念网协同",
    "effect": "保持分散小队的冲锋时序",
    "requires": [
      "X67"
    ],
    "built": [],
    "cost": {
      "gold": 121,
      "spirit": 38
    }
  },
  {
    "id": "X71",
    "lane": "X",
    "chapter": 11,
    "name": "灵机融合",
    "effect": "允许术式借机械节点传播",
    "requires": [
      "X68"
    ],
    "built": [],
    "cost": {
      "gold": 126,
      "spirit": 37
    }
  },
  {
    "id": "X72",
    "lane": "X",
    "chapter": 11,
    "name": "双脉共鸣",
    "effect": "把科技标点和灵识标记连成一条协同链",
    "requires": [
      "X70",
      "X71"
    ],
    "built": [],
    "cost": {
      "gold": 135,
      "spirit": 40
    }
  },
  {
    "id": "B45",
    "lane": "B",
    "chapter": 11,
    "name": "数据指挥中心",
    "effect": "训练可跨队协同的指挥兵",
    "requires": [
      "T67"
    ],
    "built": [],
    "cost": {
      "gold": 180,
      "materials": 52
    }
  },
  {
    "id": "B46",
    "lane": "B",
    "chapter": 11,
    "name": "自主机库",
    "effect": "部署可重组编队的机动单位",
    "requires": [
      "T69"
    ],
    "built": [],
    "cost": {
      "gold": 184,
      "materials": 54
    }
  },
  {
    "id": "B47",
    "lane": "B",
    "chapter": 11,
    "name": "合域主阵",
    "effect": "训练合域使并维持多队护阵",
    "requires": [
      "X67"
    ],
    "built": [],
    "cost": {
      "gold": 188,
      "materials": 56
    }
  },
  {
    "id": "B48",
    "lane": "B",
    "chapter": 11,
    "name": "双脉枢纽",
    "effect": "连接赛博指令、灵阵和混编生产",
    "requires": [
      "X72",
      "T72"
    ],
    "built": [],
    "cost": {
      "gold": 192,
      "materials": 58
    }
  },
  {
    "id": "U45",
    "lane": "U",
    "chapter": 11,
    "name": "赛博指挥兵",
    "effect": "标点后让不同兵种依次压制和冲锋",
    "requires": [
      "T72"
    ],
    "built": [
      "B45"
    ],
    "cost": {
      "gold": 140,
      "materials": 26
    }
  },
  {
    "id": "U46",
    "lane": "U",
    "chapter": 11,
    "name": "自主机动组",
    "effect": "遇重火力自动分队绕行再合流",
    "requires": [
      "T69"
    ],
    "built": [
      "B46"
    ],
    "cost": {
      "gold": 143,
      "materials": 27
    }
  },
  {
    "id": "U47",
    "lane": "U",
    "chapter": 11,
    "name": "合域使",
    "effect": "使多队共享撤退护盾与恢复",
    "requires": [
      "X67"
    ],
    "built": [
      "B47"
    ],
    "cost": {
      "gold": 146,
      "spirit": 28
    }
  },
  {
    "id": "U48",
    "lane": "U",
    "chapter": 11,
    "name": "双脉协同兵",
    "effect": "同时接收科技标点和修仙护阵",
    "requires": [
      "X72",
      "T72"
    ],
    "built": [
      "B48"
    ],
    "cost": {
      "gold": 149,
      "spirit": 29
    }
  }
];
export const TREE_UNIT_OFFSET = 14;
export const IMPLEMENTED_TREE_CHAPTERS = 6;
export const LEGACY_TREE_CHAPTERS = 4;
export const treeChapterLimit = profile => profile?.expedition ? IMPLEMENTED_TREE_CHAPTERS : LEGACY_TREE_CHAPTERS;
export const PLAYABLE_TREE_NODES = TREE_NODES.filter(n => n.chapter < IMPLEMENTED_TREE_CHAPTERS);
export const playableTreeNodes = profile => TREE_NODES.filter(n => n.chapter < treeChapterLimit(profile));
export const TREE_BY_ID = new Map(TREE_NODES.map(n => [n.id,n]));
