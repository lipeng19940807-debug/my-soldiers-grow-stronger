# QA9 紧急触控补丁最终包存档独立复验

结论：本地存档/旧档兼容/租约专项通过，未发现新的存档阻塞。本结论不是手机触控或真实 TapTap 宿主验收。

- 包：my-soldiers-grow-stronger-0.6.0-test.3-taptap-h5-qa9.zip。
- SHA-256：dd2de8abc9fef339ac356e1193c949988259fab3f157e34be65c4b82f8c60fdc。
- 大小：31,670,506 字节；ZIP完整性通过。
- 源HEAD：c9f17ba155a65c890cbfbb8ad5125ce7239fc950。
- 包内44个src文件及index.html全部与当前源文件字节相同。工作树仅dist三文件为构建输出变动，未发现src未提交差异。
- 对比QA8的解压模块，save、save-session、profile、region-save-migration、expedition-restore、expedition、region-north、tree-progression、tree-data、expedition-cloud-save共10个存档/数据相关模块完全未变。无存档结构或命名空间变更，顶层schema仍1，expedition.version仍2。

直接针对解压QA9包执行已审计脚本：

1. audit-lease.mjs：29/29通过。真实QA6包模块生成的八阶/80节点/30兵种/1000兵高档迁移保持字段及旧journal；两组30次紧配额、损坏/异常/静默拒写和恢复保护均通过。
2. lease-lifecycle-audit.mjs：13/13通过。真实acquireSaveSession获得能力后测试双页争锁、失效交接、恢复/迁移入口，含26个操作边界争锁/重入与26个释放/交接场景。
3. 满保留集峰值136308 B ≤ 合成配额136520 B；北境全完成峰值132612 B ≤ 合成配额132824 B。配额为UTF-16 key+value合成计数，不是真实浏览器磁盘容量。

证据均在 /tmp/soldiers-region-save-audit.qJG63o/：

- final-qa9-summary.json
- results-final-qa9/report.json
- results-final-qa9-lifecycle/report.json
- audit-final-qa9.log
- lease-final-qa9.log
- 可复现脚本 audit-lease.mjs、lease-lifecycle-audit.mjs

剩余边界：没有由本专项验证真实手机触控、TapTap/iOS Web Locks可用性、真实云往返、IndexedDB镜像、真正BFcache或浏览器存储驱逐。锁只约束同源同锁名的新协议页面，不能阻止已加载旧未锁开发页面或任意绕锁写入。未读任何实际用户浏览器存储，未修改运行源码、构建或提交。
