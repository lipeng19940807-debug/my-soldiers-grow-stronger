# 区域版发布前本地存档审计

结论：**修复前不放行 QA7**。高进度迁移和配额故障保护通过，但检测到跨标签可复现的静默回退/覆盖；当前正等待独占写会话修复后的独立复验。此审计不涉及真实用户浏览器存储，全部写入为内存 Storage 或本 /tmp 目录。

## 审计对象

- 源码：`/Users/lipeng1/Documents/Codex/2026-11-08/soldiers-region2/source`，审计最终候选 HEAD `9848423230d072cdcf6b727cb208b27f768400da`。
- 旧正式候选样本：`my-soldiers-grow-stronger-0.5.3-test.1-taptap-h5-qa6.zip`，SHA-256 `a57e782e7eac399b68249046297a1a9b4184a835c953b6deab61b8c79d5e8551`。
- 新候选：`my-soldiers-grow-stronger-0.6.0-test.1-taptap-h5-qa7.zip`，SHA-256 `fa34170a85463548131c7965a4c0e0f4eefc02346458970a107df1be192f381f`。
- 新包解压后 save/profile/region-save-migration/expedition/region-north 五模块与候选源码字节相同。主审计也以解压模块重复执行，结果相同。未做实际宿主启动。
- 旧/新 save.js 完全相同；发现的并发缺陷属于已有协议，非区域迁移新引入。
- 注意命名：顶层仍 `schema:1`，升级的是 `expedition.version:1→2`。

## 测试样本与结果

使用从真实 QA6 ZIP 解压的 game/profile/tree/progression/expedition/save 模块构造并验证旧档，不用新版 normalize 伪装旧档。样本：边境八阶、80 成长节点、16 建筑、30 可用兵种、1000 总兵力、每类 80 级/技能10、198 河谷探索格、全旧据点和事件、满生产建筑、待结算八阶重战。通过旧版实际 SaveStore 写三次，填满旧 journal，然后迁移。

- 原有全部字段（除明确变化的 revision/updated/expedition.version）逐项深比较保持；新增北境默认值。
- 原 `.head/.slot0/.slot1/.slot2` 全部逐字节不变，冻结迁移备份包含完整旧 journal。
- 八阶待结算战斗跨版本继续，收益与旧模块一致，重复结算被拒绝。
- 满保留集紧配额连续 30 次保存+启动入口重载通过；新旧 journal 和迁移备份合计9键，三槽有界，不清空或删旧档。
- 北境和河谷均满探索、满据点的另组 30 次保存重载通过。
- 真正配额不足、记录或索引阶段 QuotaExceeded/Security/Unknown 错误、静默拒写均明确失败；保留可靠提交和内存可导出进度。
- 迁移备份/记录/索引任一阶段拒写均不修改旧 journal。
- 损坏/缺失区域索引故意阻止启动，不自动回退旧档；原字节可导出。底层扫描取得的实际恢复来源在失败 save/restore 中保留。显式有效导入可恢复。
- 仅剩一个有效记录时，配额/权限/静默拒写后该唯一来源保留。
- 普通常规过期标签、同指针 ABA、旧命名空间页面继续保存隔离通过。
- **但任意操作间抢占并发不安全，见下节。**

计数：主审计在源码和最终 QA7 包各 **28 PASS / 1 FAIL**；原项目 save 与 region-save-migration 现有测试 **51/51 PASS**，显示已有回归未覆盖该并发窗口。

## 并发阻塞证据

最小复现：`node /tmp/soldiers-region-save-audit.qJG63o/reproduce-head-race.mjs`。仅合成 Storage，不读取浏览器。输出轨迹并以1退出。

1. 初始 head=2，revision=3，gold=100。
2. A 暂存 gold=109，完成 save.js 第50行最后 assertCurrent，尚未执行第51行 setItem(head)。
3. B 连续提交两次：slot0/revision4/gold1100；slot1/revision5/gold3100。两次 save 都返回 true、“已保存”。
4. A 写过期 head=0；读回 slot0 不是自己的暂存，所以 A 返回 false、“提交未成功”。
5. 正常 loadRegionProfile 启动返回 ok:true、revision4、gold1100。已成功的 revision5/gold3100 仍在 slot1，却被合法但过期指针遮蔽，静默回退2000。

证据：`race-evidence-source.json` 与 `race-evidence-final-qa7.json`。

此外，`adversarial-interleavings.mjs` 在 A 保存每个可观察原子 Storage 操作前/后注入 B 连续1/2/3次保存，固定相同时间戳。旧协议 13 个操作点、78 个交错场景中发现20个不满足安全条件。更严重场景：A首次 assertCurrent 的 head/slot 两次读之间 B成功提交后，A读到旧slot仍匹配，接着覆盖 B权威slot，后续才报“其他页面更新”；B成功记录可能已被删除。完整原始证据：`adversarial-before-fix.json`（包括失败场景内存键值）。

这是允许多代理交错的同步假 Storage 故障注入，不是真浏览器线程时序测试；不能将其写成真机已复现。它证明读/比较/写协议本身没有互斥，不应靠重复 assert 声称 CAS。

## 体积与峰值

采用 UTF-16 的 key+value 字节作保守、可复现合成配额，非浏览器实际磁盘用量。

- 旧高进度 profile：6932 UTF-8 B / 13864 UTF-16 B。
- 旧三槽 journal：41720 UTF-16 B。
- 新迁移后含未结束八阶战斗 profile：7472 UTF-8 B / 14944 UTF-16 B。
- 冻结完整迁移备份（含键）：49520 UTF-16 B。
- 首次迁移完成总占用：106280 B；迁移写入峰值106324 B。
- 新旧三槽满保留集：136264 B；30次保存峰值136308 B；合成上限136520 B。额外完整快照约15002 B，放不下；覆盖非受保护旧槽仍可以安全完成。
- 仅够旧档+完整迁移备份的上限91240 B时，尝试峰值106276 B失败，旧档/备份都保持，无新head。
- 北境全完成样本比未结束30兵种战斗样本更小（6548 UTF-8 B）；其报告中的累计peak含配额开启前的初始化，不能当作阶段配额内峰值。

## 明确未覆盖/局限

- 无真实 iOS / TapTap 宿主、真实浏览器多进程竞争、真正磁盘配额/驱逐、IndexedDB 镜像或云端往返验收。
- 未读任何玩家真实存档；高进度数据为旧正式包模块生成并验证的合成样本。
- 新命名空间索引错误会保全并阻断，必须显式导入，不属于自动恢复游戏。
- `.damaged.<timestamp>` 明确损坏后导入的保护档未设置全局保留上限；重复损坏/导入可增长。不是本次主失败项，但不能称所有备份总量有界。
- 最终的写会话修复会新增 Web Locks 宿主能力依赖，缺失API时fail-closed必须在实际渠道验证并明确提示。

## 复现入口

- 主审计：`node audit.mjs [sourceRoot] [oldZip] [outputDirectory]`。
- 最小竞争：`node reproduce-head-race.mjs [sourceRoot]`。
- 操作边界交错：`node adversarial-interleavings.mjs [sourceRoot] [report.json]`。
- 完整结果：`results/report.json`、`results-final-qa7/report.json`。
- 保存的可复用旧档/原 journal/迁移后档：上述 results 目录内三个 JSON。

所有脚本与证据仅在本目录内。未修改项目源码、build 或 commit。
