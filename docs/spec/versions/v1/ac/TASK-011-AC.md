# TASK-011 单屏独立应用

| AC | 验证 | 结果 |
|---|---|---|
| v1.REQ-005-AC-001 | Playwright 读取实际双 4K 布局，隔离图库与提交接口，左、右分别只提交对应设备。TestSingleDisplay 校验输出文件，TestPatchSpan 逐像素核对保留区域 | 自动通过，Windows 真实写入 BLOCKED |
| v1.REQ-005-AC-002 | TestPartialKeepsOtherRecord、TestPartialRollback 验证空图、未知和重复目标、写入或保存失败，只回滚已写目标 | PASS |
| v1.REQ-006-AC-001 | TestPartialKeepsOtherRecord 从磁盘重新载入，未选屏失效记录保留且不影响目标屏 | PASS |
| v1.REQ-009-AC-002 | TestSchedule 校验只提交计划绑定设备且另一屏记录保持不变 | PASS |

[单屏回归报告](../reports/TASK-011-report.md)
