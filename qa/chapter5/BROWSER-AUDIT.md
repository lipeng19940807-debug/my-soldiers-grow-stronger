# 仅本地纯内存浏览器验收页

地址：http://127.0.0.1:4345/qa/chapter5/browser-audit.html

启动：项目根目录执行 node qa/chapter5/browser-server.mjs。仅监听127.0.0.1，不公开局域网；当前已启动。生产src、dist和ZIP均未改。

文件：browser-audit.html、browser-audit.css、browser-audit.mjs、browser-server.mjs。

## 按钮

- 四新兵画像：正式unitPortrait与fieldAbility，四张图和能力文案。
- 自然档军队：加载natural-tech-7319/state-ready-repeat3.json真实路线checkpoint；正式armyMarkup，372兵/2598金；可切换兵种，其他训练升级动作禁用。
- 自然档成长树：正式mountTree、真实61/100成长进度；第五章20项已实际购买。所有树操作commit仅改本页对象，刷新丢弃。正式组件可能显示“已保存”，本页顶部明确指临时内存而非玩家存档。
- 合成20满槽：明确标记合成100节点/20建筑fixture，不是自然解锁。点击更多→查看营地建筑，检查20格/滚动；不改自然档。
- 四兵战场预警：合成双方各48人（四新兵各12），等级10/技2，正式FieldBattle/drawField。先720步预热，自动900帧后停止；暂停后可单步1/60秒观察落点预警。
- 1000在场压力：合成双方各500人、合计1000在场；四兵比例150/150/100/100，独立500上限。预热720步后固定600个rAF样本自动停止。

页面文字呈现frameIntervalMs、stepAndDrawMs的p50/p95/max，alive/pending/effects/burns峰值、样本数、战斗结果、viewport与DPR。固定1/60模拟步，预热/隐藏页/暂停不计；这不是手机FPS保证，也不是玩家自然拥有1000新兵的证明。

## 隔离

不加载main.js，不实例化SaveStore，不访问localStorage/sessionStorage/IndexedDB，不导入用户档，不上传结果。只同源GET源码、资产和QA检查点。CSP仅允许self请求，外站脚本/图片/连接全部禁止；HTTP只GET/HEAD，POST返回405。没有云API调用，也没有自动外网请求。所有fixture与临时交易仅存在内存。

## 已做与未做

已完成node --check、HTML/JS/CSS/图集/checkpoint HTTP200、CSP检查、POST405和非允许目录403检查。此worker未打开浏览器，尚无实际浏览器帧指标，待父任务用CUA检视，不能声称画面/性能已通过。
