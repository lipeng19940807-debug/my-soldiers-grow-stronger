# 独占存档会话修复独立复验

## 结论

当前 `0.6.0-test.2` 修复源码的本地存档专项通过，未发现新的阻塞。先前 QA7 的已成功存档被旧页面覆盖/静默回退问题，在**使用同源、同锁名的新协议页面**之间被 lifetime Web Locks 会话隔离；同会话同步重入也被拒绝。随后已对 QA8 最终 ZIP 的解压模块重跑兼容、配额和会话专项并通过，详见末节。该结论仍不等于真实手机宿主验证。

本次只读项目文件，仅在 /tmp 或内存 Storage 中写入，未改源码、构建、提交或真实浏览器存档。

## 本次独立执行

1. `audit-lease.mjs`：**29/29 通过**。实际调用当前 production `acquireSaveSession`，经模拟 Web Locks manager 得到真实 session，再传给 SaveStore 与 loadRegionProfile；没有伪造 active capability。
   - 真实 QA6 ZIP 模块生成合法高档：八阶、80 节点、16 建筑、30 兵种、1000 兵力、80级/技能10、全河谷探索、待结算八阶战斗。
   - 新版迁移保持原字段；旧三槽 journal 与冻结备份逐字节保持。
   - 30 次满保留集紧配额保存+重载，以及另组北境/河谷全探索30次保存重载。
   - 记录/指针写入异常、静默拒写、真正配额不足、恢复来源保护、损坏索引显式恢复、导入/旧页面命名空间隔离。
   - 原竞争窗口变成同 session 重入拒绝。该项不声称模拟两个已获锁页面；真正双 acquire 单列于下一脚本。
2. `lease-lifecycle-audit.mjs`：**13/13 通过**，含当前三槽满集下的 **26 个操作边界争锁/重入场景 + 26 个边界失效/交接场景**。
   - A 已获锁时，B 的真实 acquire 返回 busy；B 无法初始化、迁移、保存、restore、导入或写恢复前保护备份。可以读取/导出已经存在的有效档。
   - A 释放后 B 重新获锁并重读，两次保存后旧 A 对象及延迟导入回调均不能更改任何键值。
   - 缺 API、拒绝、异常、未响应超时、迟到 grant、锁生命周期失败均 fail-closed，无自动无锁降级。
   - 无会话、伪造、错误 prefix、已关闭能力均不能写 journal、迁移备份或损坏档保护副本。
   - 保存进行中要求释放时，能力立即失效，但 native lock 保留至当前同步写操作结束，再容许后继进入。
   - 迁移前释放不写迁移备份；normalization 中失效不提交新 head；迁移/恢复失败跨会话交接后旧档保持。
   - pagehide-before-grant、BFcache 重载逻辑检查了当前 main.js 实际代码，属于静态契约检查，非真正 BFcache 事件实测。
3. 项目已有 save / region-save-migration / expedition-restore 专项：**77/77 通过**。
4. 当前 dist 的 save/save-session/profile/region-save-migration/expedition-restore/main/expedition/region-north 八模块与审计源码逐字节相同。此项不替代未来 QA8 ZIP 检查。

## 体积与峰值

合成配额按 UTF-16 key+value 字节计算，不代表真实浏览器磁盘用量。

- 旧高档 profile：6932 UTF-8 B；新迁移后 profile：7472 UTF-8 B。
- 旧三槽 journal：41720 B；冻结迁移备份含键：49520 B。
- 首次迁移总占用106280 B，峰值106324 B。
- 满保留集30次：末占用136264 B，峰值 **136308 B ≤ 配额136520 B**；额外完整快照约15002 B，无法再容纳。
- 北境全完成30次：末占用132568 B，阶段峰值 **132612 B ≤ 配额132824 B**。
- 新旧三槽加指针、冻结迁移备份共9键；锁未在 localStorage 新增租约或无限增长记录。

## 证据边界与剩余项

- 本次独立执行是 Node+隔离 Storage+模拟 Web Locks lifetime，不是真实手机/TapTap宿主。父任务另报告实际 Chrome 第二页 busy、关闭第一页后可进入、训练后刷新保持80金/98粮/25兵、离开返回通过；不能据此断言 BFcache 实际发生。
- 实际 TapTap/iOS 宿主是否支持并允许 navigator.locks 尚未验收。没有能力时会阻止进入游戏并保留存档；不能写“所有手机都可正常升级”。
- QA8 最终 ZIP 的静态包及隔离模块专项已通过；真实云端往返、IndexedDB镜像、浏览器实际配额/驱逐仍未验收。
- 锁仅约束使用同锁协议的页面，无法阻止任意脚本或已加载的旧未锁0.6开发页面直接写同名空间。旧 QA7 从未上传；开发旧页 `1978648755` 关闭未确认，须保留为开发环境风险，不能声称已关。
- 正式旧448454用 `dadao.save`，区域版用 `dadao.regions.save`，互不覆盖。此边界下未发现必须再次换 namespace 的理由；换键会额外引入迁移。
- 顶层 schema 仍为1，升级的是 expedition.version 1→2。
- 新命名空间索引损坏仍采取阻断+保全+显式导入，不自动回退。
- 多次损坏后显式导入生成的 `.damaged.*` 保护档仍无整体保留上限；本次未把所有异常备份总量声称有界。

## 复现文件和命令

所有文件位于 `/tmp/soldiers-region-save-audit.qJG63o/`：

- 本报告：`README-lease-retest.md`。
- 高档/兼容/配额脚本：`audit-lease.mjs`。
- 双会话/失效/恢复入口脚本：`lease-lifecycle-audit.mjs`。
- 报告与逐项证据：`results-lease/report.json`、`results-lease-lifecycle/report.json`。
- 合法旧档、原始journal、迁移后档：`results-lease/legacy-high-progress-v1.json`、`legacy-journal.json`、`migrated-v2.json`。
- 日志：`audit-lease.log`、`lease-lifecycle-audit.log`、`existing-tests-lease.log`。
- 修复前报告与最小复现保留在 `README-audit.md`、`reproduce-head-race.mjs`，作为历史失败证据，不应用旧脚本绕过新会话判定当前锁失效。

`node audit-lease.mjs <源码或解压game根目录> <旧QA6.zip> <高档输出目录>`

`node lease-lifecycle-audit.mjs <源码或解压game根目录> <会话输出目录> <上一步高档输出目录>`

脚本不依赖源码测试助手，可直接对解压最终包运行。最终包需在临时父目录提供 `package.json` 的 `type: module` 以供 Node 读取浏览器 ESM，不修改包内模块。

## QA8 最终 ZIP 追加核验

- 文件：`/Users/lipeng1/Documents/Codex/2026-11-08/soldiers-region2/releases/my-soldiers-grow-stronger-0.6.0-test.2-taptap-h5-qa8.zip`。
- SHA-256：`79588af8991cb92c6f8f9b8f130aae77cab079717575c359ef571cef86418d1e`。大小31,670,143字节。
- `unzip -t` 完整性通过；包内全部 src 模块与已审计当前源码字节相同，包含 save-session.js，入口版本0.6.0-test.2。
- 直接以解压 game 根目录执行 `audit-lease.mjs`：**29/29通过**。
- 直接以解压 game 根目录执行 `lease-lifecycle-audit.mjs`：**13/13通过**，含26个边界争锁/重入与26个边界释放/交接。
- 所有 accepted write 都用解压包实际 acquireSaveSession 产生的会话，未借用源码的session模块或绕锁存档构造器。
- 证据：`results-final-qa8/report.json`、`results-final-qa8-lifecycle/report.json`、`audit-final-qa8.log`、`lease-final-qa8.log`。
- 结论：本次本地存档审计未发现阻止准备自测上传的新问题；手机/TapTap宿主能力、真实云同步、未关闭旧开发页等边界仍按上节记录，不承诺绝不丢档。
