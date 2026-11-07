# 边境出征情报：设计与实现边界

## 产出与最小布局
- AI 设计参考：design/frontier-intel-blueprint.png。不是运行截图。
- 风格延续军队整编参考：横屏、宣纸水墨、我军蓝／敌军赭红。保留大地图和山口定位，不采用关卡列表。
- 地图弹层两栏：左侧显示真实敌军兵种、人数、等级和生效特性；右侧显示实际出征队伍的前排／远程／治疗组成及两条优先提示。
- 提示只有可核事实与可选建议，没有胜率、推荐战力、保证或强制流派。等级比较不含统领、研究、战技加成。
- 奖励、升级上限、已胜阶重战和离开路径沿用已有规则。重战不可写继续升阶。
- 布阵右上角显示折叠情报，默认收起。展开内部滚动，交战时完全移除，避免遮挡战场操作。

## 设计图与代码对应
- 图中为第7阶示例：1000敌军、46级、林地；铁枪卫550／御剑兵250／筑基灵医200。我军1000名70级棍棒勇士是演示数据，不代表用户存档或推荐阵容。
- 图片使用「整编军队」快捷入口。实际入口仍遵循既有军队操作及训练须返营的限制。
- 实际文本使用「治疗只恢复存活单位生命，不复活阵亡士兵」和「阵亡扣除库存」，避免误解。
- 图中山口建筑略带侧面轮廓。实际地图渲染不改，仍为现有垂直俯视。
- 手机版缩小装饰标题，优先保证数据和按钮；不得直接把整张图贴成不可交互页面。
- 敌方青铜盾卫没有执行玩家专用换位逻辑，文案只写实际护盾。其他玩家专用 treeTick 动作也不擅自写给敌军。
- 铁枪卫内部 range=61 触发有射程攻击分支，但射程短，界面职业归为长兵前排。

## 集成与 API
新增 src/frontier-intel.js、src/frontier-intel.css、tests/frontier-intel.test.mjs。
修改 expedition-battle-ui.js：仅布阵显示可折叠真实情报；冷却进度分母改为 battle.skillCooldown(kind)，支持 B04 的24秒治疗。

frontierIntel(profile, encounter, {playerRows?}) 返回：
- tier
- player、enemy：roster、total、roles、percentages、averageLevel、minLevel、maxLevel。
- roster 项：type、name、count、level、role、ability。
- roles 为 frontline、ranged、healing，三类互斥，总和等于实际人数。
- newEnemyTypes：与上一阶真实生成队伍相比新增的兵种。
- facts：按优先级排序的 {id,title,fact,advice,priority}，建议取前两项。
- notes、levelComparisonNote。

敌军唯一来源为 encounterArmy(encounter)，不冻结第6阶兵种。
进战前只计算真实 deployed；进战后默认采用 encounter.army 快照，也可显式提供 battle.original[0]。
armyIntel、intelRole、enemyFieldAbility 可单独用于只读显示。

主代理负责在主 CSS 导入 frontier-intel.css、地图弹层接入和 package.json 测试命令登记。

## 已验证与待验
- 新增8项专项＋原UI合同6项，共14项通过。覆盖八阶来源、出征/留营、本战快照、不变性、角色互斥、纯前排事实、治疗占比、空队伍、敌方生效特性、战前折叠/战时移除和24秒冷却进度。
- 当次 npm test：215/215通过。新专项当时尚未登记在该命令，已单独执行。
- npm run build：成功，输出 Built dist — static browser H5, no external runtime dependencies。
- 未冒充视觉验收。主代理完成导入与地图弹层后，应在1280×720、844×390、667×375实际检查：滚动、折叠、比例切换、开战移除、按钮、安全区与溢出。

## 图像生成记录
内置 image_gen，以 design/army-blueprint.png 为风格参考。第一次图中演示等级80，第二次仅改成70，符合首次第7阶时当前等级上限。旧图未覆盖。

完整初次提示如下，最终修正要求是仅将“80级”改成“70级”，其余保持：
```text
Use case: ui-mockup. Create one polished 16:9 landscape Chinese mobile strategy game design reference. This is a NEW frontier military intelligence popup overlay, NOT a level selection page. The attached army interface is STYLE REFERENCE ONLY: warm parchment, Chinese ink watercolor, blue player troops and rusty red enemy accents, ink borders, readable dark Chinese type. Preserve that established visual identity with much calmer ornament and clean hierarchy.
Background: strictly vertical top-down ink-painted overworld, winding path, forest canopy, river, little blue squad stopped beside a mountain-pass fort. Keep 20 percent of map visible around a large central parchment modal, dimmed but recognizable. NO side view, NO perspective troop scene, NO stage list or stage cards.
Modal title top: "山口边境 · 7阶", subtitle "出征情报 · 设计参考". Top right small close X.
Two main columns: left width 55% "敌军编成", right width 45% "我军准备". Left header has three clear metrics "1000 人", "46 级", "林地". Three slim enemy rows with tiny ink portraits and very legible exact text:
"铁枪卫 550" with "架枪挡冲"
"御剑兵 250" with "无视低掩体"
"筑基灵医 200" with "治疗并施加护气"
Right header "当前出征 1000 人", with a restrained blue proportion bar and text "棍棒勇士 1000 · 80级". Below a parchment warning block titled "纯近战缺少接应", text "接敌前会承受远程攻击。", "补入远程与治疗兵，避免只靠人数。"
Below these columns, a clear 3-item tactical brief, each with simple small icon and short Chinese text:
"掩体不能挡住御剑"
"治疗只救存活队友"
"阵亡不会自动补回"
Footer one compact line "胜利可提高等级上限 · 战利品按实际入库". At very bottom aligned buttons: left neutral "暂时绕行", middle blue "整编军队", right larger red "前往布阵". Under buttons microcopy "每方在场最多500，其余为有限后备".
Keep all text readable, no giant ornate header. Use generous space and icon/text grouping, visually suitable for eventual responsive HTML/CSS. No fictional win odds, no guaranteed win badge, no recommendation percentage, no invented unit controls, no new world regions. Label design reference clearly.
```

