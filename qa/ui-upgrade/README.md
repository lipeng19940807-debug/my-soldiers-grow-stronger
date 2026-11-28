# 横屏前端改造 · 0.7.0-dev.3

从标题页进入游戏即可体验。地图保留当前目标、粮食、金币、队伍和日时钟，靠近目标才显示交互按钮。右下「军队」「营地」「成长」「地区」为四个固定入口。以下为 844×390 横屏的实际游戏画面，分区记录另附改造前截图、独立 ImageGen 设计稿和原尺寸验收图。

| 页面 | 本次调整及查看入口 |
| --- | --- |
| [探索与事件](map/README.md) | 目标、日结与远征指引可按需展开。到达据点后可在事件卡查看代价并选择行动。 |
| [军队与营地](army-camp/README.md) | 选兵后可直接调度、训练和升级。营地集中显示生产、援助及成长建筑，北境与赤沙采用相同操作位置。 |
| [成长与地块](growth/README.md) | 以左侧路线、中央关系图和右侧节点详情浏览成长；营地的建筑入口可跳到地块，退出后返回营地。 |
| [布阵、战斗与战报](battle/README.md) | 战前配置阵型与掩体，战中收展指挥栏，战后查看战果、成长建议与奖赏明细。 |

## 手机预览

### 探索与事件

![探索地图](map/mobile-preview/world-844.jpg)
![烽火台事件](map/mobile-preview/event-844.jpg)

### 军队与营地

![军队整编](army-camp/mobile-preview/after-army-844.jpg)
![营地](army-camp/mobile-preview/after-camp-844.jpg)

### 成长与地块

![成长树](growth/mobile-preview/tree-844.jpg)
![营地地块](growth/mobile-preview/slots-844.jpg)

### 布阵、战斗与战报

![布阵](battle/mobile-preview/after/deploy-844.jpg)
![战斗指挥](battle/mobile-preview/after/combat-844.jpg)
![满载战报](battle/mobile-preview/after/report-844.jpg)

## 验收结果

使用 Chromium 触屏上下文，从正式静态构建进入游戏。地图可见比例按靠近交互目标时视口面积扣除可见控件的外接矩形计算。战报使用同时有奖励、勋章、老兵进展和成长建议的存档。

| 横屏视口 | 地图可见 | 地图顶部信息高度 | 成长地块 | 战斗指挥栏高度 | 战报正文使用 / 可用高度 |
| --- | ---: | ---: | --- | ---: | ---: |
| 667×375 | 82.5% | 69 px | 6 列 × 4 行 | 86 px | 306 / 306 px |
| 844×390 | 85.6% | 69 px | 6 列 × 4 行 | 86 px | 321 / 321 px |
| 1280×720 | 94.9% | 69 px | 6 列 × 4 行 | 86 px | 651 / 651 px |

原始测量与点击检查按页面保存于[地图](map/layout.json)、[军队和营地](army-camp/layout.json)、[成长](growth/checks.json)、[战斗和战报](battle/layout.json)。[赤沙端到端回归](desert-regression.json)覆盖跨区往返、烽火台修复、遭遇运输队、攻城布阵和第 24 块地建设。既有 636 项单测全部通过。TapTap X5 容器和实体手机尚待复测。

## 本地复验

运行 `npm test`、`npm run build`，然后执行上一级目录的 `启动新版试玩.command`。下列命令使用同一个本地试玩地址，测试存档在各自独立的浏览器上下文创建。

```sh
export UI_URL='http://127.0.0.1:4356/?test=1'
node qa/ui-upgrade/map/check.mjs
node qa/ui-upgrade/growth/check.mjs
QA_URL="$UI_URL" node qa/ui-upgrade/army-camp/check.mjs
UI_GAME_URL="$UI_URL" node qa/ui-upgrade/battle/verify.mjs
```
