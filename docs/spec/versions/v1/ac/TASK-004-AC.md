# TASK-004 验收矩阵

| AC | 预期 | 状态 | 实测与限制 |
|---|---|---|---|
| v1.REQ-005-AC-001 |  实际各屏显示对应预览，混合 DPI 时无交换或跨屏裁错，Windows 返回成功后才提示成功。  | BLOCKED | 实机 GetStatus 返回 0x03，幻灯片已配置且启用。按用户条件不切换桌面。 |
| v1.REQ-005-AC-002 |  缺图定位到目标屏，忙时不重复执行，失败保留原壁纸并报告原因。  | PASS | TestCommit、TestPreview、TestRestore 覆盖缺图、互斥、应用失败及提交失败后恢复，系统边界使用替身。 |
| v1.REQ-006-AC-001 |  未应用的草稿不覆盖成功记录，启动不改桌面，缺失文件提示重选，断开的屏幕不会误配。  | PASS | TestCommit 和 TestInvalidState 校验重启恢复、失效文件、损坏配置保护。 |

详见[测试报告](../reports/v1-report.md)。
