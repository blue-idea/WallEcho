# TASK-018 跨屏局部更新性能

| 验收项 | 检查 | 结果 |
|---|---|---|
| v1.REQ-004-AC-001、v1.REQ-005-AC-001 | TestCachedSpanParity 校验左右屏五种填充方式，缓存与非缓存 JPEG 字节一致。TestLocalSpanInput 使用双 4K 图片校验两侧 | PASS |
| v1.REQ-005-AC-002 | TestPreviewReuse 验证过期条件，TestRejectedSpanUpdate 验证回滚，TestPatchSpan 检查保留区域 | PASS |
| v1.REQ-009-AC-002 | TestSchedule 与手动更新走相同的提交逻辑 | PASS |

[隔离性能记录](../reports/TASK-018-report.md)
