# 日时钟 + 巡逻密度合并候选

- 日期：2026-11-08。设备：Mac Studio，Node v24.11.1、真实 Chrome 桌面响应式视口。
- 候选：0.6.1-test.2，build ID `qa11-clock-patrol-r2`，只打包，未上传 TapTap、未提审、未正式发布。
- 独立工作树：`/Users/lipeng1/Documents/Codex/2026-11-08/soldiers-clock-patrol/source`，分支 `candidate/day-clock-patrol`。不修改 QA10 原工作树及 releases。
- 合并双亲：日时钟 `6cb273d42e6be11a2a136a2b4711156a4063dbae` 与巡逻密度 `30840ea4e851cf4e36ce54b6ff3308bc4c90a67e`。

## 合并与修改
- `src/expedition.js` 自动合并后人工审查：保留日结真实差额回执及两区共用120秒时钟，同时保留六槽巡逻、旧档补槽、可复现种子生成、营地安全圈和限量刷新。
- 唯一文本冲突在 `package.json` 测试列表，保留 `expedition-clock.test.mjs` 与 `patrol-density.test.mjs`，未删原测试。
- package 与设置页候选版本统一到0.6.1-test.2，重新生成整个 dist。
- 实测发现从营地返回立即开日时钟时，普通营地 toast 会短时遮挡确认标题。已在 clockHelp 打开时隐藏 toast，并加一条 DOM/RAF 回归；未改变其他提示、日结规则和地图素材。
- 继续沿用 `qa/day-clock/ai-design-reference.png`（设计参考），没有重做 AI 设计；实机证据在本目录 browser/。

## 本次合并后执行的验证
- `npm test`：443/443通过，0失败，见 tests.log（原双方442项 + 新toast回归1项）。
- 时钟+巡逻专项：25/25通过，见 special-tests.log。包含120秒日结、600秒五日、零粮/欠薪/上限clamp真实净值、跨区/读档、所有暂停模式、快进遇敌停止、取消/失效按钮重复确认、保存失败重试不重复发奖、32个种子、旧档迁移、刷新冷却、阵亡与pending战斗保留。
- `npm run build` 通过；`git diff --check`通过。dist/src 与 source/src逐文件保持一致。
- `scripts/audit-candidate-assets.mjs`：117条静态引用/动态图集注册引用可解析；所有62个构建文件经本地HTTP逐个获取，200且与磁盘逐字节一致。见 assets.json。不是平台域名可达性验收。
- Chrome普通正式dist运行，隔离 origin `http://127.0.0.1:4189/?test=1`，使用产品导入UI载入合法河谷、北境、危险场景fixture，未写用户真实存档。
- 两区 × 844×390、740×390、667×375：24个布局状态（地图/确认/结算/营地），25张实机图（另含危险遭遇）。逐项AX/DOM测量在 browser/*-report.json 与 layout-metrics.json。
- 六组取消不跨日；六组确认仅14→15、15→16、16→17，粮100→112→124→136，金160不变。进度重置；暂停说明清楚；地图HUD距摇杆最少44.5px；八个底部按钮至少44×44；确认框及操作按钮在视口内。窄屏营地使用原有内部滚动内容区，并非所有生产内容同时可见。
- 667危险存档点击确认后进入战前布阵，快进停止；真实模型专项核验此类遭遇在日结前发生、不提前发奖。见 danger-667-interrupted.png。
- 最终Chrome日志读取：0 error、0 warn，browser/browser-errors.json。

## 性能与边界
- clock-performance.json：30次/区安全营地一天快进，河谷CPU中位22.65ms/P95 25.15ms，北境中位64.32ms/P95 72.35ms。Mac Studio Node CPU，不代表手机、浏览器渲染或GPU。
- patrol-performance.json：合并后重跑18组真实FieldBattle模型顺序战斗/三种可负担投入及两区3600步CPU。位置由测试设置以隔离战斗，不冒充自然游玩/真实玩家反馈。
- 多存档/恢复/失败路径通过隔离内存存储自动测试，浏览器分别导入两区旧档；TapTap云快照、真机触控/刘海/安全区、容器帧率尚未验收。没有宣布手机性能合格。
- 最新“替换地图敌队简笔画”和“战斗缩放”不在此包，本包未改素材/战斗镜头。后续应从本合并commit另开分支。

## 后续变更边界
- 地图敌队：`src/expedition-art.js` squad()，`src/region-north-art.js` patrol flag()，共享加载 `src/expedition-assets.js`；现有 atlas/troops 可作风格参考，建议用独立透明敌队图集，保留追击/警戒/迷雾反馈。
- 战斗缩放：`src/expedition-battle-art.js` fieldProjection()/drawField()、`src/expedition-ui.js` fieldTransform与pointerup逆变换、`src/expedition.css`。必须同步镜头绘制与输入坐标，不劫持技能、掩体和集结操作；本轮toast与时钟也在expedition-ui.js，合并时不可覆盖。

- 打包复核时把 index.html 的旧缓存版本串同步到0.6.1-test.2-clock-patrol；再次全测/build/资源审计。最终包为r2，早期未上传包保留不覆盖。截图对应相同最终运行JS/CSS，仅入口缓存查询串更新。
