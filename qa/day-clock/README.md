# 日时钟与结束今日候选

## 范围
基于 QA10 `90b8a81a2ca162af664460929d39df59ca1723a3`，独立工作树 `soldiers-day-clock/source`，分支 `feature/day-clock`。不修改原已发布工作树，不上传、不提审、不正式发布。野外敌军密度属于另一独立任务，本候选没有修改。

## 设计与实现
- `ai-design-reference.png` 是内置 image_gen 生成的设计参考，不是游戏实机。参考现有北境 844×390 与河谷纸质地图画风，保留黄褐纸张、深棕描边、赭金进度条。最终 UI 为原生 DOM/CSS，而非整张贴图。
- 地图左上：资源栏、当日与日结剩余、当天已过进度条、暂停原因、当前兵力/建筑对应的实际日结净变化预告；河谷/北境一致。
- 点击日时钟打开说明。说明打开时冻结世界；关闭后恢复。底部“结束今日”使用同一说明/确认面板。
- “确认结束今日”在原地按原有 `advanceWorld` 逐步模拟，最多一次日结。巡逻照常行进，先遇敌则立即停止、进入布阵。不会瞬移、跳过战斗或绕过事件结果。军饷不足仅金币归零，不产生负债或减兵。
- 日结实际粮/金差额与简短低粮/欠薪警告常驻 HUD；不使用会遮挡时钟的日结 toast。原普通操作 toast 仍沿用原样。
- 两区营地显示剩余时间、暂停与回地图提示。河谷生产净变化改用边界截断后的实际预计变化。
- 不改120秒时长、经济、战斗参数或存档结构。模型 daily() 仅增加实际差额返回值。

## 自动验证
- `npm test`: 436/436 通过（原418项+新增18项），见 `tests.log`。
- 专项 `node --test tests/expedition-clock.test.mjs`: 18/18，见 `clock-tests.log`。
- `npm run build`: 通过，见 `build.log`。`git diff --check` 通过。
- 用60Hz步长模拟120秒恰一日、600秒恰五次日结；不是实际十分钟人工试玩。
- 真实 UI 模块在确定性 DOM/RAF fixture 内验证地图站立/总览继续、菜单/营地/说明/暂停/后台/布阵/战斗/战果/事件/收据冻结、恢复不跳时、反复说明开关可继续操作。
- 验证跨区/存档剩余不丢失，正常/零粮/欠薪/资源上限净变化等于真实差额，日结后预告刷新。
- 快进验证：仅一次日结、遇敌提前中止、取消无结算、脱离DOM的重复确认不重复执行、保存失败锁住操作，重试只保存一次结果。

## 设计提示词
内置 image_gen；输入 `qa/region2/north-map-844x390-fixture.jpg` 为风格参考：
“Use case: ui-mockup. Create a landscape 844:390 proportion design concept for this Chinese parchment map strategy game. Reference image is style/layout reference only. Preserve map, controls, paper beige dark brown ink and muted teal visual language. Redesign ONLY top-left HUD within width 300px height 100px: first row region + food + gold + army, second row a bold 第 1 日 and 日结剩余 01:24, third row a highly legible wide horizontal day progress track filled 30% in ochre with subtle dawn/sunset endpoints, fourth row 时间流动中 · 预计粮 -5 / 金 +12. Keep objective panel below HUD, never overlap bottom joystick or bottom buttons. Show separate small inset paper card illustrating paused state 已暂停 · 回地图继续 and daily result 第 2 日 · 粮 -5 · 金 +12. It is an AI design reference, label 日时钟 · 设计参考. Restrained production-feasible interface, no new mechanics, no photorealism.”

## 限制
独立浏览器响应式验收另存报告和实机截图；合法测试 fixture 不等于自然养成进度，也不等于物理手机/TapTap 容器。平台测试包尚未上传，正式发布未执行。最近日结提示只在本次挂载生命周期保留，不新增存档字段。

## 独立浏览器复验
`browser/` 包含真实 Chromium 运行截图、report.json、测试脚本和合法测试存档 fixture（隔离 origin，不修改用户真实进度）。
- 844×390、740×390、667×375 × 河谷/北境，共6组；八个底部按钮均至少44×44，无HUD/摇杆重叠。
- 六组说明/营地/暂停冻结，地图推进，返回地图恢复；取消结束今日进度差0，确认仅第14→15日一次结算。
- 日结无遮挡时钟的toast；667营地按钮均在卡内；确认框两按钮完整可见。
- 667野外危险fixture快进遇巡逻即停布阵，第14日/进度41.0167/粮100/金160，未提前发日结收益。
- 25张截图、零pageerror。是桌面浏览器响应式实测，不是物理手机或TapTap容器验收。
- 首轮发现并修复：日结toast遮住时钟、667营地纵排按钮溢出。交付保存修复后的复验结果。
- 快进性能补测：Mac Studio Node新档30次，中位19.0ms、P95 22.7ms，见 `fast-forward-performance.json`；不代表手机性能。
