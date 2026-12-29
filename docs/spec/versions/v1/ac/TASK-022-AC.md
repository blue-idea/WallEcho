# TASK-022 验收矩阵

| v1.REQ-011 | 验收证据 | 状态 |
|---|---|---|
| AC-001 | TestMacIndependent、TestSingleDisplay、Windows amd64 交叉构建 | 通过，Windows 运行待实机确认 |
| AC-002 | TestMacScreens、TestMacLayout、TestReconnect、TestMacRejectEmpty | 只读枚举及隔离测试通过 |
| AC-003 | TestPartialRollback、TestCommit、TestSchedule | 隔离事务通过，原生动态壁纸恢复不保证 |
| AC-004 | 真实异图、拔插和空间切换 | BLOCKED，项目禁止自动写真实桌面 |

[测试记录](../reports/TASK-022-report.md)
