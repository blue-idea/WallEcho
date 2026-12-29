# TASK-017 单屏应用验收

| 验收项 | 测试 | 结果 |
|---|---|---|
| v1.REQ-005-AC-001 | TestPatchSpan、TestRecoverLegacySpan、TestLocalSpanInput 验证左右目标、旧 PNG、JPEG 提交、保留区域与前一代文件 | 隔离 PASS，系统实际显示待验 |
| v1.REQ-005-AC-002 | TestSpanReadback、TestReadbackRules、TestRejectedSpanUpdate、TestPartialRollback 验证延迟、空路径、回滚、旧图保留和临时文件清理 | PASS |
| v1.REQ-009-AC-002 | TestSchedule 通过相同提交路径验证计划目标 | PASS |

[排查与验证记录](../reports/TASK-017-report.md)
